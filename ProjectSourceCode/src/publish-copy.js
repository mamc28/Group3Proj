document.addEventListener('DOMContentLoaded', () => {
  const dialog = document.getElementById('publish-copy-dialog');
  const declineButton = document.getElementById('decline-publish-copy');
  if (!dialog || !declineButton) return;
  declineButton.addEventListener('click', () => dialog.close());
  dialog.showModal();
});
