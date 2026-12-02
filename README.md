# stratego-render

Motor de render **público** de los videos de **Stratego Café y Juegos** (Remotion + Three.js + React Three Fiber).
Existe solo para renderizar en GitHub Actions con minutos gratuitos (los repositorios públicos no consumen la cuota).

## Qué hay aquí (y qué no)

- ✅ El código de animación de los videos explicativos (Virus!, UNO, Got Five!), efectos de sonido y música generados
  por código, tipografías libres, emojis Twemoji, el logo de Stratego y la narración **ya generada** (MP3).
- ❌ **Ninguna clave** (ElevenLabs u otras): la voz se genera en el repositorio privado y aquí solo llega el audio.
- ❌ Fotos del local o de clientes, borradores y guiones en preparación: viven en el repositorio privado.

## Cómo generar un video (también desde el celular)

**Actions → «Renderizar video» → Run workflow** → elige el video y los trozos → espera ~12–15 min →
descarga el MP4 en **Artifacts** (se borra a los 3 días; descárgalo antes).

Si el MP4 de esa misma versión ya existe, el workflow no vuelve a renderizar (marca «forzar» para repetirlo).

## Cómo se ahorra tiempo

1. `preparar`: instala dependencias (con caché), comprueba el código, genera la música y hace el bundle **una vez**.
2. `render`: 4–8 trozos en paralelo que solo restauran la caché y renderizan.
3. `unir`: mezcla voz + efectos + música y une los trozos.

## Licencias

- Remotion: gratuito para personas y empresas de hasta 3 empleados ([licencia](https://www.remotion.dev/license)).
- Three.js / React Three Fiber: MIT. Tipografías Montserrat, Lilita One y Pirata One: SIL OFL 1.1.
- Emojis: Twemoji © Twitter/X y colaboradores, CC-BY 4.0.
- Efectos y música: originales, generados por código (`scripts/sfx_*.py`, `scripts/musica_*.py`).
- Narración: ElevenLabs (el uso comercial depende del plan de la cuenta) y Piper (Got Five!).
- **Virus!** (Tranjis Games), **UNO** (Mattel) y **Got Five!** (Blue Orange) son marcas de sus dueños; los videos son
  explicativos no oficiales con ilustraciones propias.
- Logo de **Stratego Café y Juegos**: propiedad del local, no se permite su reutilización.
