import {Config} from '@remotion/cli/config';

// Configuración global de render.
// WebGL por software (SwiftShader vía ANGLE): funciona en servidores sin GPU,
// como los runners de GitHub Actions. Se puede sobrescribir con --gl=angle.
Config.setChromiumOpenGlRenderer('swangle');
Config.setVideoImageFormat('jpeg');
Config.setJpegQuality(92);
Config.setCodec('h264');
Config.setCrf(18);
Config.setPixelFormat('yuv420p');
Config.setOverwriteOutput(true);
// Tiempo extra: el render por software de cada fotograma 3D puede tardar.
Config.setDelayRenderTimeoutInMilliseconds(120000);
