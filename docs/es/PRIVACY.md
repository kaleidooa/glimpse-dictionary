# Privacidad

[English](../../PRIVACY.md) | [한국어](../ko/PRIVACY.md) | [日本語](../ja/PRIVACY.md) | [中文](../zh/PRIVACY.md)

Actualizado el 13 de diciembre de 2026.

Esta es una traducción de la [versión en inglés](../../PRIVACY.md). Si hay alguna diferencia, prevalece la versión en inglés.

Glimpse no tiene cuentas, analíticas, anuncios ni servicio propio en un servidor. El proyecto se mantiene en [kaleidooa/glimpse-dictionary](https://github.com/kaleidooa/glimpse-dictionary).

## Diccionario y lista de palabras

En una página autorizada, Glimpse guarda en memoria la última posición del cursor. Al pulsar el atajo o hacer clic en la acción de búsqueda, lee la palabra y el texto cercano. Si hay texto seleccionado, el atajo lee la selección. Los campos de entrada y las zonas editables quedan excluidos.

Al buscar una palabra, se añade automáticamente a la lista de palabras de la extensión, guardada en IndexedDB en tu dispositivo, incluidas las palabras que todavía no tienen definición. Se guardan la palabra, su forma base, los significados disponibles y su atribución, la hora de la última búsqueda y el estado de aprendizaje. Las búsquedas repetidas actualizan la misma entrada. No se guardan frases, direcciones de páginas, nombres de PDF ni contenido de PDF.

Puedes borrar palabras una a una, exportar en CSV o JSON e importar JSON de forma local. Al importar solo se añaden las palabras que todavía no están en la lista. Las listas de versiones anteriores se migran en el primer uso. La demo usa una base de datos aparte. Al quitar la extensión se borra su lista de palabras. Conserva una copia en JSON si quieres restaurarla.

### Lectura de PDF

Un archivo local se lee en tu dispositivo. Al abrir un PDF en línea en el lector de Glimpse, el documento se pide a su origen sin cookies ni referente. El origen recibe la información de red habitual, incluida tu dirección IP. Glimpse no sube el PDF ni conserva una copia.

## Idiomas y diccionarios descargables

Recién instalado, Glimpse lee inglés y lo explica en coreano con un diccionario que forma parte de la extensión. En los ajustes puedes elegir otro par entre inglés, coreano, español, japonés y chino. La elección se guarda en el dispositivo.

El diccionario de otro par se descarga solo cuando pulsas **Download** en los ajustes. Glimpse hace entonces dos peticiones al repositorio público del proyecto en GitHub, en `raw.githubusercontent.com`: una para la lista de diccionarios publicados y otra para el archivo del diccionario. La segunda indica los dos idiomas. Ninguna lleva cookies, referente, palabras ni contenido de la página. GitHub recibe la información de red habitual, incluida tu dirección IP, y la trata según sus propias políticas. Glimpse comprueba el archivo con su suma SHA-256 publicada y lo guarda en el IndexedDB de la extensión. Desde entonces, las palabras de ese par se buscan en el dispositivo. **Remove** borra el diccionario, y al quitar la extensión se borran todos.

El japonés y el chino se escriben sin espacios entre palabras. Para saber dónde empieza y dónde termina la palabra bajo el cursor, la página entrega a la extensión hasta 40 caracteres alrededor del cursor. Se comparan con el diccionario del dispositivo y no se guardan ni se envían a ningún sitio. En todos los pares salvo inglés explicado en coreano, la frase que rodea a la palabra no se usa.

## Enlaces de búsqueda y de origen

Cuando no hay resultado se ofrece un enlace de búsqueda: Naver Dictionary cuando el inglés se explica en coreano, Wikcionario para los demás idiomas. Las entradas de un diccionario descargado enlazan además con las páginas de Wikcionario de las que proceden. Solo al hacer clic en un enlace se envía la palabra en una URL a ese sitio, junto con la información habitual de una visita web; puede quedar en el historial del navegador. Glimpse no abre ni consulta estos enlaces por su cuenta.

## IA de Chrome, opcional

La IA de Chrome está desactivada de forma predeterminada y solo se usa cuando el inglés se explica en coreano. **Prepare and enable Chrome AI** permite que Chrome descargue los modelos. Con la opción activada, una búsqueda puede usar hasta 600 caracteres de la frase que contiene la palabra, la posición de la palabra y las descripciones públicas de los significados del diccionario. Gemini Nano procesa todo ello en el dispositivo. Las direcciones de las páginas y las frases nunca se envían a un diccionario en línea ni a un servidor de IA. Las explicaciones en inglés pueden traducirse al coreano en el dispositivo. El proceso de la extensión guarda en memoria hasta 64 explicaciones sin contexto. La lista de palabras se actualiza cuando hay un significado en contexto o su traducción local.

## Búsqueda en línea, opcional

La búsqueda en línea está desactivada de forma predeterminada y solo se aplica cuando el inglés se explica en coreano. Si la activas y Chrome permite el acceso, las palabras inglesas que faltan se envían una a una por HTTPS a `api.dictionaryapi.dev`. Glimpse no envía frases, direcciones de páginas, cookies ni referentes. El proveedor puede ver tu dirección IP y la hora de la petición; lo que haga su servidor queda fuera del control de este proyecto. Consulta [Free Dictionary API](https://dictionaryapi.dev/).

La comprobación de conexión envía la palabra fija `serendipity`. Guardar una palabra encontrada solo en línea puede repetir su búsqueda. Al desactivar la opción dejan de hacerse consultas en línea.

## Traducción de frases

Al pulsar el atajo con texto seleccionado, o al hacer clic en el botón con forma de libro que aparece junto a la selección, el texto seleccionado, hasta 2.000 caracteres, se procesa con la API Translator de Chrome en el dispositivo, entre los dos idiomas elegidos en los ajustes. Chrome puede descargar un modelo de idioma en el primer uso. Glimpse no envía ese texto a un servidor de traducción ni guarda la selección o el resultado. Al cerrar el resultado se cancela la traducción en curso. La disponibilidad depende del navegador y de los permisos de la página.

Si la traducción local falla, **Send to Google Translate** es un enlace externo opcional. Al hacer clic, la selección se envía a Google en una pestaña nueva. El texto va incluido en la URL y puede quedar en el historial del navegador. Google recibe además la información habitual de una visita web y trata el texto según sus propias políticas. Glimpse nunca abre este enlace por su cuenta.

## Preferencias y permisos

El idioma de la interfaz, el idioma que lees y el de los significados, si están activadas la IA de Chrome y la búsqueda en línea, y la lista de sitios permitidos se guardan en el dispositivo. El idioma predeterminado de la interfaz es el inglés.

Al instalarse, la extensión pide acceso a los sitios web HTTP y HTTPS. El uso automático está activado de forma predeterminada, de modo que cada página está lista para el primer atajo o la primera selección de texto. Los detectores de la página guardan la última posición del cursor y mantienen la selección en memoria de forma temporal. No recorren la página ni buscan palabras por su cuenta. `activeTab` y `scripting` permiten además la activación desde la ventana de la extensión.

Al desactivar el uso automático en todos los sitios se detienen los lectores activos y se vacía la lista de sitios individuales. Después puedes activar sitios concretos desde la ventana de la extensión. Las palabras guardadas y el ajuste del diccionario en línea no cambian. Este interruptor no revoca los permisos de sitio de Chrome; estos se gestionan en los ajustes de extensiones de Chrome.

## Laboratorio experimental de la mirada

La cámara se enciende solo después de que hagas clic en **Connect webcam** y concedas el acceso. Las imágenes se procesan en el dispositivo y no se guardan ni se transmiten. Al desconectar la cámara o cerrar el laboratorio se detiene la captura.

El laboratorio guarda en su propio localStorage valores de rasgos de ojos y cara, coordenadas de la mirada, marcas de tiempo, texto y frases, la calibración, los objetivos y resultados de las pruebas, el tamaño de la ventana y el estado del desplazamiento. Estos datos aparecen en las exportaciones del laboratorio. **Clear experiment records** borra los registros locales y la calibración. Las páginas web normales no recogen datos de la mirada.

Solo un laboratorio ejecutado aparte en localhost, con una clave de OpenAI configurada por quien lo desarrolla, puede enviar a OpenAI una palabra que falta y su frase. Se aplican las condiciones del proveedor y los cargos de su API. La extensión de Chrome no hace estas peticiones.

## Enlaces y contacto

Los enlaces al código y a GitHub se abren solo al hacer clic. Las incidencias y los comentarios en GitHub son públicos; para informar de un error no hace falta adjuntar contenido privado ni exportaciones. Para problemas de seguridad, usa el [informe privado](../../SECURITY.md).

Los datos de usuario se usan únicamente para las funciones descritas aquí, de acuerdo con los requisitos de uso limitado de la política de datos de usuario de Chrome Web Store. No se venden ni se usan para publicidad. Los cambios en el tratamiento de los datos se reflejarán en este documento y en el producto.
