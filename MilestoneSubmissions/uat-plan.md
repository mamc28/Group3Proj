# Scramble user acceptance testing

Tester 01 tested the deployed Scramble app on December 2, 2026, using Google
Chrome on Windows 11. All four cases passed.
[Deployed app](https://group3proj-jkrk.onrender.com/login)

| Case | Expected result | Status | Observation |
| --- | --- | --- | --- |
| TC01 — Create an account and sign in | Registration succeeds, an incorrect password is rejected, and valid credentials open Home. | Pass | Registration and sign-in worked as expected. |
| TC02 — Create and save a flashcard set | A new set appears under **Your sets** and opens with the saved card. | Pass | The tester created, saved, and reopened the flashcard set successfully. |
| TC03 — Study a card and rate recall | Flipping the card reveals the answer and rating options. After the rating is saved, the card leaves the current queue. | Pass | The tester initially had trouble leaving the flashcards page, then found and used **Exit distraction-free studying**. |
| TC04 — Check progress after signing back in | The review and the set’s study progress remain visible after signing out and back in. | Pass | The tester confirmed that progress was still visible after signing back in. |
