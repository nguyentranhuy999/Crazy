'use strict';
const $ = id => document.getElementById(id);
const game = $('game'), fire = $('fire'), screenButton = $('screen'), soundButton = $('sound');
const icons={
  play:'M6 4L20 12 6 20Z',
  pause:'M8 5V19 M16 5V19',
  on:'M11 4 5.5 9H2v6h3.5l5.5 5z M15 8a5.5 5.5 0 0 1 0 8 M18 4.5a10 10 0 0 1 0 15',
  off:'M11 4 5.5 9H2v6h3.5l5.5 5z M16 9l6 6m0-6-6 6',
  reset:'M3 4v6h6 M3.6 10a8.7 8.7 0 1 1 1.3 7',
  full:'M9 4H4v5 M15 4h5v5 M4 15v5h5 M20 15v5h-5',
  exit:'M4 9h5V4 M20 9h-5V4 M9 20v-5H4 M15 20v-5h5'
};
function icon(button,name){
  button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[name]+'"/></svg>';
}
icon(soundButton,'on');
icon($('reset'),'reset');
icon(screenButton,'full');
if (!(game.requestFullscreen || game.webkitRequestFullscreen)) screenButton.style.display='none';
screenButton.onclick = () => {
  if (document.fullscreenElement || document.webkitFullscreenElement)
    (document.exitFullscreen || document.webkitExitFullscreen).call(document);
  else (game.requestFullscreen || game.webkitRequestFullscreen).call(game);
};
function updateScreenIcon() {
  const full = document.fullscreenElement || document.webkitFullscreenElement;
  icon(screenButton,full?'exit':'full');
  screenButton.title = full ? 'Thoát toàn màn hình (F)' : 'Toàn màn hình (F)';
}
document.addEventListener('fullscreenchange',updateScreenIcon);
document.addEventListener('webkitfullscreenchange',updateScreenIcon);

if(matchMedia('(pointer:coarse)').matches) $('hint').textContent='Kéo để xoay · Chụm hai ngón để thu phóng';
