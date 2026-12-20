(() => {
  const dialog = document.getElementById('fee-detail-dialog');
  const openButton = document.getElementById('receipt-detail-open');
  if (!dialog || !openButton) return;
  const closeButton = dialog.querySelector('.fee-detail-close');
  const open = () => {
    if (typeof dialog.showModal === 'function') {
      if (!dialog.open) dialog.showModal();
    } else {
      dialog.setAttribute('open', '');
    }
    document.body.classList.add('fee-detail-open');
  };
  const close = () => {
    if (typeof dialog.close === 'function') {
      if (dialog.open) dialog.close();
    } else {
      dialog.removeAttribute('open');
    }
    document.body.classList.remove('fee-detail-open');
  };
  openButton.addEventListener('click', open);
  if (closeButton) closeButton.addEventListener('click', close);
  dialog.addEventListener('click', event => {
    if (event.target === dialog) close();
  });
  dialog.addEventListener('close', () => document.body.classList.remove('fee-detail-open'));
})();
