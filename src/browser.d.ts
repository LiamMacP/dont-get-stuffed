interface Navigator {
  standalone?: boolean;
}
interface Window {
  webkitAudioContext?: typeof AudioContext;
}
interface HTMLElement {
  webkitRequestFullscreen?: HTMLElement['requestFullscreen'];
}
interface Document {
  webkitFullscreenEnabled?: boolean;
  webkitFullscreenElement?: Element;
  webkitExitFullscreen?: Document['exitFullscreen'];
}
