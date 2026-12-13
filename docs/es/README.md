# Glimpse

Coloca el cursor sobre una palabra y pulsa <kbd>Alt</kbd> + <kbd>Q</kbd>. Su significado aparece junto a la palabra, justo donde estás leyendo. Al principio Glimpse lee inglés y lo explica en coreano, y puedes [elegir otros idiomas](#elige-tus-idiomas).

[English](../../README.md) | [한국어](../ko/README.md) | [日本語](../ja/README.md) | [中文](../zh/README.md) | [Instalación](#instalación) | [Desarrollo (en inglés)](../DEVELOPMENT.md)

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="../images/word-lookup.png">
  <img src="../images/word-lookup.gif" alt="El cursor se mueve hasta la palabra book en la frase I read a book on the train. Con Alt pulsado, al pulsar Q se abre junto a la palabra una ventana de Glimpse con el sustantivo coreano 책, 도서 (un libro). Después el cursor va a book en Let’s book a room for tonight. Las mismas teclas muestran el verbo 예약하다 (reservar).">
</picture>

La demostración usa los idiomas iniciales: texto en inglés con significados en coreano.

## Una palabra, dos significados

> I read a **book** on the train. → **책** (un libro)
>
> Let’s **book** a room for tonight. → **예약하다** (reservar)

Para ver el significado que corresponde a cada frase, como aquí, activa los **significados en contexto**. Glimpse usa entonces la IA de Chrome en tu dispositivo para elegirlo. Funciona con texto en inglés explicado en coreano.

<details>
<summary>Activar los significados en contexto</summary>

En un dispositivo compatible, abre **Settings → Contextual meanings with Chrome AI → Prepare and enable Chrome AI**. La primera vez puede descargar varios GB. Al buscar una palabra aparece primero la entrada del diccionario y se actualiza cuando el significado en contexto está listo. Mientras la IA de Chrome trabaja, un pequeño anillo gira junto a **AI** en la ventana. Si el significado no encaja, haz clic en **AI** para pedir otra lectura. Una palabra que el diccionario no tiene se explica en una línea, con su categoría gramatical y un significado breve, y se marca como generada por IA.

</details>

## Traduce una frase

Arrastra para seleccionar una frase y pulsa <kbd>Alt</kbd> + <kbd>Q</kbd>. Chrome la traduce en tu dispositivo al idioma que elegiste para los significados, coreano si no lo cambias, y la traducción aparece junto a la selección. Mientras la frase siga seleccionada, el atajo traduce esa frase esté donde esté el cursor. Haz clic en otro lugar para quitar la selección y volver a las palabras sueltas.

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="../images/sentence-translation.png">
  <img src="../images/sentence-translation.gif" alt="El cursor arrastra sobre la frase The night train leaves at ten, so we still have time for dinner. y la selecciona. Con Alt pulsado, al pulsar Q se abre bajo la selección una ventana de Glimpse con la traducción al coreano 야간 열차는 10시에 출발하므로 아직 저녁을 먹을 시간이 있습니다.">
</picture>

El texto que seleccionas no se envía a ningún servidor. Hace falta Chrome 138 o posterior en un ordenador. La primera traducción puede necesitar descargar un modelo una sola vez: si la ventana lo pide, pulsa su botón para empezar.

## Elige tus idiomas

Abre **Settings → Languages** y elige el idioma que lees y el idioma en que quieres los significados. Puedes combinar dos cualesquiera entre inglés, coreano, español, japonés y chino.

- El diccionario de inglés explicado en coreano viene con Glimpse.
- Para cualquier otra combinación, pulsa **Download** una vez. El diccionario de esos dos idiomas, de 0,6 a 8,2 MB, se guarda en tu dispositivo y desde entonces las palabras se buscan sin conexión.
- Las frases seleccionadas se traducen entre esos mismos dos idiomas.

Conviene saber:

- Los diccionarios descargables se elaboran a partir de Wikcionario, así que algunas combinaciones conocen menos palabras y dan significados más escuetos que otras.
- Las palabras japonesas y chinas se muestran con su lectura, en kana o pinyin. Los significados en chino usan caracteres simplificados, y también se reconoce el texto en caracteres tradicionales.
- Los significados en contexto con la IA de Chrome y el diccionario en línea opcional solo funcionan con inglés explicado en coreano.
- Los menús y los ajustes de Glimpse están en inglés o en coreano.

## Instalación

Descarga Glimpse desde GitHub mientras se prepara su publicación en Chrome Web Store.

1. Descarga el último `Glimpse-<versión>.zip` desde [GitHub Releases](https://github.com/kaleidooa/glimpse-dictionary/releases) y descomprímelo en una carpeta que vayas a conservar.
2. En `chrome://extensions`, activa el **Modo de desarrollador**, haz clic en **Cargar descomprimida** y selecciona la carpeta que contiene `manifest.json`.
3. Abre **Settings → Languages** y [elige tus idiomas](#elige-tus-idiomas). Después abre una página en el idioma que lees, coloca el cursor sobre una palabra y pulsa <kbd>Alt</kbd> + <kbd>Q</kbd>. Para cambiar el atajo, abre `chrome://extensions/shortcuts`.

### Actualizar una instalación existente

1. Sustituye los archivos de la carpeta que cargaste por el contenido del nuevo ZIP. Mantén `manifest.json` en la misma ruta. Si cargaste la carpeta `dist-extension` de este repositorio, vuelve a generarla con `npm run build:extension`.
2. Abre `chrome://extensions` y haz clic en **Recargar** (↻) en la tarjeta de Glimpse. Al conservar la misma instalación se mantienen tu lista de palabras, tus ajustes y los diccionarios descargados.
3. Recarga la página que estabas leyendo y prueba <kbd>Alt</kbd> + <kbd>Q</kbd>. La tarjeta de Glimpse muestra la versión instalada.

## PDF y repaso de palabras

En un PDF en línea, pulsa **Alt+Q** para abrirlo en el lector de Glimpse. Para un PDF descargado o privado, elige **Open PDF** en la extensión y selecciona el archivo. Coloca el cursor sobre texto seleccionable y pulsa **Alt+Q** para buscar una palabra. El lector abre archivos de hasta 256 MiB. Los documentos escaneados como imagen necesitan antes una capa de texto mediante OCR.

Abre **My words** para repasar tus búsquedas, de la más reciente a la más antigua. Las palabras repetidas actualizan la misma entrada y conservan su estado de aprendizaje. Las palabras que todavía no tienen definición también quedan en la lista.

<details>
<summary><strong>Compilar desde el código fuente</strong> (Node.js 24)</summary>

```sh
npm ci
npm run build:extension
```

Carga `dist-extension` en Chrome. Usa `npm run dev` para la demo web o `npm test` para ejecutar las pruebas.

</details>

[Privacidad](PRIVACY.md) | [Informar de un problema de seguridad](../../SECURITY.md) | [Licencia MIT](../../LICENSE) | [Créditos y licencias de los diccionarios](../../THIRD-PARTY-NOTICES.md)
