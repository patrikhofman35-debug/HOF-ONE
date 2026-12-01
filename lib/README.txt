Volitelné: knihovny three.js lokálně (hra pak nepotřebuje CDN a jede i offline).
Stáhni tyto soubory (three.js r128, licence MIT) a ulož je SEM pod stejnými názvy:

  three.min.js               https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js
  Sky.js                     https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/objects/Sky.js
  EffectComposer.js          https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/postprocessing/EffectComposer.js
  RenderPass.js              https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/postprocessing/RenderPass.js
  ShaderPass.js              https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/postprocessing/ShaderPass.js
  CopyShader.js              https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/shaders/CopyShader.js
  LuminosityHighPassShader.js https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/shaders/LuminosityHighPassShader.js
  UnrealBloomPass.js         https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/postprocessing/UnrealBloomPass.js
  FXAAShader.js              https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/shaders/FXAAShader.js

Hra se nejdřív pokusí načíst knihovny z CDN; když to nejde (offline, CDN nedostupné), vezme je odsud.
