/* UI repair: preserve modal cancellation without creating duplicate microphones.
   The multilingual microphone buttons are managed by static/core/app.mjs. */
(()=>{
  const closeDialog=id=>{const dialog=document.getElementById(id);if(dialog?.open)dialog.close();};
  document.addEventListener('click',event=>{
    const cancel=event.target.closest('#cancelLog,#cancelCheckin');
    if(!cancel)return;
    event.preventDefault();
    event.stopImmediatePropagation();
    closeDialog(cancel.id==='cancelLog'?'logDialog':'checkinDialog');
  },true);
})();
