const router = require('express').Router({ mergeParams: true });
const { timingSafeEqual } = require('node:crypto');
const { db } = require('./db');
const { ACCESSIBLE_DECK_SQL } = require('./deckAccess');

router.use((req, res, next) => {
  res.set('Cache-Control', 'private, no-store');
  if (req.method === 'POST') {
    const token = Buffer.from(typeof req.body.csrfToken === 'string' ? req.body.csrfToken : '');
    const expected = Buffer.from(req.session.deckCsrf || '');
    if (!expected.length || token.length !== expected.length || !timingSafeEqual(token, expected)) {
      return res.status(403).send('Your form expired. Reload and try again.');
    }
  }
  next();
});

function fail(status, message) { throw Object.assign(new Error(message), { status }); }
function handleError(res, error) {
  if (error.status) return res.status(error.status).send(error.message);
  console.error('Points study failed:', error.code || error.message);
  return res.status(500).send('Unable to load points-based study. Please try again.');
}

// Use the same access policy as the ordinary study mode and serialize with edits.
async function loadDeck(t, req) {
  const args = [req.params.id, req.session.user.user_id];
  const deck = await t.oneOrNone(ACCESSIBLE_DECK_SQL + ' FOR UPDATE OF d', args);
  if (!deck) fail(404, 'Set not found.');
  const revision = await t.one('SELECT points_revision FROM decks WHERE deck_id = $1', [deck.deck_id]);
  return { ...deck, ...revision };
}

async function loadAttempt(t, req, deck) {
  const id = req.params.attemptId;
  if (!/^[1-9]\d*$/.test(id) || Number(id) > 2147483647) fail(404, 'Attempt not found.');
  const attempt = await t.oneOrNone(`SELECT * FROM point_attempts
    WHERE attempt_id = $1 AND user_id = $2 AND deck_id = $3 AND revision = $4`,
    [id, req.session.user.user_id, deck.deck_id, deck.points_revision]);
  if (!attempt) fail(404, 'Attempt unavailable. Return to the set and start again.');
  return attempt;
}

async function scoreSummary(t, deck, userId) {
  const args = [deck.deck_id, deck.points_revision, userId];
  const best = await t.one(`SELECT MAX(score) AS best FROM point_attempts
    WHERE deck_id = $1 AND revision = $2 AND user_id = $3 AND completed_at IS NOT NULL`, args);
  const result = { personalBest: best.best, hasBest: best.best !== null };
  if (deck.visibility === 'published') {
    const leaderboard = async weekly => t.any(`SELECT u.username, MAX(p.score) AS score
      FROM point_attempts p JOIN users u ON u.user_id = p.user_id
      WHERE p.deck_id = $1 AND p.revision = $2 AND p.completed_at IS NOT NULL
        AND (p.user_id = $3 OR EXISTS (SELECT 1 FROM friendships f
          WHERE f.user_id = $3 AND f.friend_id = p.user_id AND f.status = 'accepted'))
        ${weekly ? "AND p.completed_at >= CURRENT_TIMESTAMP - INTERVAL '7 days'" : ''}
      GROUP BY u.user_id, u.username ORDER BY score DESC, u.username ASC LIMIT 10`,
      [deck.deck_id, deck.points_revision, deck.user_id]);
    result.allTime = await leaderboard(false);
    result.weekly = await leaderboard(true);
  }
  return result;
}

router.get('/', async (req, res) => {
  try {
    const data = await db.tx(async t => {
      const deck = await loadDeck(t, req);
      const count = await t.one('SELECT COUNT(*)::int AS total FROM flashcards WHERE deck_id = $1', [deck.deck_id]);
      return { ...deck, ...count, ...await scoreSummary(t, deck, req.session.user.user_id), isPublished: deck.visibility === 'published' };
    });
    res.render('pages/points-study', data);
  } catch (error) { handleError(res, error); }
});

router.post('/start', async (req, res) => {
  try {
    const attempt = await db.tx(async t => {
      const deck = await loadDeck(t, req);
      const cards = await t.any('SELECT card_id FROM flashcards WHERE deck_id = $1 ORDER BY random()', [deck.deck_id]);
      if (!cards.length) fail(400, 'This set has no cards.');
      await t.none('DELETE FROM point_attempts WHERE user_id = $1 AND deck_id = $2 AND completed_at IS NULL', [req.session.user.user_id, deck.deck_id]);
      return t.one(`INSERT INTO point_attempts(user_id, deck_id, revision, card_ids)
        VALUES($1, $2, $3, $4) RETURNING attempt_id`,
        [req.session.user.user_id, deck.deck_id, deck.points_revision, cards.map(c => c.card_id)]);
    });
    res.redirect(303, `/decks/${req.params.id}/points/${attempt.attempt_id}`);
  } catch (error) { handleError(res, error); }
});

router.get('/:attemptId', async (req, res) => {
  try {
    const data = await db.tx(async t => {
      const deck = await loadDeck(t, req);
      const a = await loadAttempt(t, req, deck);
      const total = a.card_ids.length;
      const common = { ...deck, attemptId: a.attempt_id, score: a.score, total, position: a.position, inAttempt: true };
      if (a.completed_at) return { ...common, finished: true, ...await scoreSummary(t, deck, req.session.user.user_id) };
      const card = await t.oneOrNone(`SELECT card_id, question, image_type,
        front_type IN ('image-text', 'image-both') AS "showFrontText"
        FROM flashcards WHERE deck_id = $1 AND card_id = $2`, [deck.deck_id, a.card_ids[a.position]]);
      if (!card) fail(409, 'The set changed. Start a new attempt.');
      return { ...common, card, cardNumber: a.position + 1 };
    });
    res.render('pages/points-study', data);
  } catch (error) { handleError(res, error); }
});

router.post('/:attemptId/answer', async (req, res) => {
  try {
    await db.tx(async t => {
      const deck = await loadDeck(t, req);
      const a = await loadAttempt(t, req, deck);
      // Ignore duplicate submissions, including double-clicks and stale tabs.
      if (a.completed_at || String(a.position) !== req.body.position) return;
      const card = await t.oneOrNone('SELECT answer FROM flashcards WHERE deck_id = $1 AND card_id = $2', [deck.deck_id, a.card_ids[a.position]]);
      if (!card) fail(409, 'The set changed. Start a new attempt.');
      const normalize = value => value.trim().toLowerCase();
      const answer = typeof req.body.answer === 'string' ? normalize(req.body.answer) : '';
      const correct = req.body.action !== 'skip' && answer !== '' && answer === normalize(card.answer);
      await t.none(`UPDATE point_attempts SET position = position + 1, score = score + $2,
        completed_at = CASE WHEN position + 1 = cardinality(card_ids) THEN CURRENT_TIMESTAMP ELSE NULL END
        WHERE attempt_id = $1`, [a.attempt_id, correct ? 1 : 0]);
    });
    res.redirect(303, `/decks/${req.params.id}/points/${req.params.attemptId}`);
  } catch (error) { handleError(res, error); }
});

module.exports = router;
