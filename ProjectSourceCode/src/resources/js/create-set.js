(() => {
    const container = document.getElementById('card-fields');
    const add = document.getElementById('add-card');
    const form = document.getElementById('create-set-form');
    if (!container || !add || !form) return;
    function renumber() {
        const cards = [...container.children];
        cards.forEach((card, index) => {
            card.querySelector('.card-number').textContent = index + 1;
            card.querySelector('.card-id').name = `cards[${index}][card_id]`;
            card.querySelector('.card-question').name = `cards[${index}][question]`;
            card.querySelector('.card-front-type').name = `cards[${index}][frontType]`;
            card.querySelector('.card-image-data').name = `cards[${index}][image]`;
            card.querySelector('.card-back-image-data').name = `cards[${index}][backImage]`;
            card.querySelector('.card-answer').name = `cards[${index}][answer]`;
            card.querySelector('.remove-card').hidden = cards.length === 1;
        });
        add.disabled = cards.length >= 100;
    }

    container.addEventListener('click', async event => {
        const button = event.target.closest('.lookup-word');
        if (!button || button.disabled) return;

        const card = button.closest('.card-fields');
        const front = card.querySelector('.card-question');
        const back = card.querySelector('.card-answer');
        const message = card.querySelector('.lookup-message');
        const word = front.value.trim();

        if (!word) {
            message.textContent = 'Type a vocabulary word in the Front field first.';
            front.focus();
            return;
        }

        if (word.length > 100) {
            message.textContent = 'Enter a word up to 100 characters.';
            front.focus();
            return;
        }

        if (back.value.trim() &&
            !window.confirm('Replace the current back text with a definition?')) {
            return;
        }

        const originalAnswer = back.value;
        button.disabled = true;
        message.textContent = 'Looking up definition...';

        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 8000);

        try {
            // Request the definition directly from the browser.
            const response = await fetch(
                `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`,
                {
                    headers: {
                        Accept: 'application/json',
                    },
                    signal: controller.signal,
                }
            );

            if (response.status === 404) {
                message.textContent = 'No definition found. Check the spelling.';
                return;
            }

            if (!response.ok) {
                throw new Error(`Dictionary API returned ${response.status}.`);
            }

            const data = await response.json();
            const entry = data?.[0];

            // Find the first meaning containing a valid definition.
            const meaning = entry?.meanings?.find(item =>
                item.definitions?.some(item =>
                    typeof item.definition === 'string' &&
                    item.definition.trim()
                )
            );

            const definition = meaning?.definitions?.find(item =>
                typeof item.definition === 'string' &&
                item.definition.trim()
            );

            if (!definition) {
                message.textContent = 'No definition found. Try another word.';
                return;
            }

            // Prevent overwriting text changed during the lookup.
            if (front.value.trim() !== word || back.value !== originalAnswer) {
                message.textContent = 'Card text changed. Click Find definition again.';
                return;
            }

            if (!container.contains(card)) return;

            back.value = definition.definition;

            // Notify other scripts that the card has been modified.
            back.dispatchEvent(new Event('input', { bubbles: true }));

            message.textContent = 'Definition added. You can edit it before saving.';

        } catch (error) {
            console.error('Dictionary lookup failed:', error);

            if (error.name === 'AbortError') {
                message.textContent = 'Dictionary lookup timed out. Please try again.';
            } else {
                message.textContent = 'Dictionary lookup is unavailable. Please try again.';
            }

        } finally {
            clearTimeout(timeout);
            button.disabled = false;
        }
    });

  add.hidden = false;
  renumber();
  add.addEventListener('click', () => {
    if (container.children.length >= 100) return;
    const card = container.firstElementChild.cloneNode(true);
      card.querySelector('.card-id').value = '';
      card.querySelector('.lookup-word').disabled = false;
      card.querySelector('.lookup-message').textContent = '';
    card.querySelectorAll('textarea').forEach(input => { input.value = ''; });
    card.querySelector('.card-front-type').value = 'text';
    card.querySelectorAll('.card-image-fields').forEach(group => {
      group.hidden = true;
      group.querySelector('.card-image-file').value = '';
      group.querySelector('.card-image-file').disabled = false;
      group.querySelector('.card-image-data').value = '';
      group.querySelector('.card-image-preview').removeAttribute('src');
      group.querySelector('.card-image-preview').hidden = true;
      group.querySelector('.card-image-error').textContent = '';
    });
    card.querySelector('.card-question-label').textContent = 'Front';
    card.querySelector('.card-answer-label').textContent = 'Back';
    container.append(card);
    renumber();
    card.querySelector('textarea').focus();
  });
  container.addEventListener('click', event => {
    const button = event.target.closest('.remove-card');
    if (!button || container.children.length === 1) return;
    button.closest('.card-fields').remove();
    renumber();
    add.focus();
  });
  container.addEventListener('change', event => {
    const card = event.target.closest('.card-fields');
    if (!card) return;
    if (event.target.matches('.card-front-type')) {
      const isImage = ['image', 'image-text', 'image-both'].includes(event.target.value);
      card.querySelector('.card-front-image-fields').hidden = !isImage;
      card.querySelector('.card-question-label').textContent = ['image-text', 'image-both'].includes(event.target.value) ? 'Front text' : isImage ? 'Image description' : 'Front';
      card.querySelector('.card-back-image-fields').hidden = event.target.value !== 'image-both';
      card.querySelector('.card-answer-label').textContent = event.target.value === 'image-both' ? 'Back text' : 'Back';
      return;
    }
    if (!event.target.matches('.card-image-file')) return;
    const fileInput = event.target;
    const group = fileInput.closest('.card-image-fields');
    const data = group.querySelector('.card-image-data');
    const preview = group.querySelector('.card-image-preview');
    const error = group.querySelector('.card-image-error');
    data.value = '';
    preview.removeAttribute('src');
    preview.hidden = true;
    error.textContent = '';
    const file = fileInput.files[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 2 * 1024 * 1024) {
      error.textContent = 'Choose a PNG, JPEG, or WebP image up to 2 MB.';
      fileInput.value = '';
      return;
    }
    fileInput.disabled = true;
    const reader = new FileReader();
    reader.onload = () => {
      data.value = reader.result;
      preview.src = reader.result;
      preview.hidden = false;
    };
    reader.onerror = () => { error.textContent = 'Unable to read the image. Please choose it again.'; };
    reader.onloadend = () => { fileInput.disabled = false; };
    reader.readAsDataURL(file);
  });
  form.addEventListener('submit', event => {
    const imageGroups = [...container.children].flatMap(card => {
      const type = card.querySelector('.card-front-type').value;
      if (type === 'text') return [];
      const groups = [card.querySelector('.card-front-image-fields')];
      if (type === 'image-both') groups.push(card.querySelector('.card-back-image-fields'));
      return groups;
    });
    let invalid = false;
    imageGroups.forEach(group => {
      if (!group.querySelector('.card-image-data').value || group.querySelector('.card-image-file').disabled) {
        group.querySelector('.card-image-error').textContent = 'Choose an image and wait for its preview before saving.';
        invalid = true;
      }
    });
    if (invalid) { event.preventDefault(); return; }

    const button = form.querySelector('[type="submit"]');
    button.disabled = true;
    button.textContent = 'Saving…';
  });
})();
