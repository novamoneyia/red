# Guía fácil: la llave secreta del cifrado post-cuántico (Q1)

Escrita para Daniel. Los comandos están probados en Windows con `age` 1.4.0 (diciembre de 2026).

## La idea, contada fácil

Las copias de seguridad con las claves de los validadores se guardan en la nube (Cloudflare R2). Hoy
están cerradas con un candado "normal". Un ordenador cuántico del futuro podría abrir ese candado, y
alguien podría guardar hoy una copia para abrirla dentro de unos años.

Vamos a poner **un candado nuevo, a prueba de ordenadores cuánticos**. Un candado tiene dos partes:

| Parte | Cómo es | Qué haces con ella |
|---|---|---|
| **Llave pública** (el candado) | Un archivo de texto largo que empieza por `age1pq1…` | Me la das a mí. Es seguro compartirla: **solo sirve para cerrar**, no para abrir. |
| **Llave secreta** (la llave que abre) | Un archivo con una línea que empieza por `AGE-SECRET-KEY-PQ-1…` | **Solo tú.** Vive en un USB, fuera del servidor y fuera de internet. |

Si pierdes la llave secreta, **nadie puede abrir las copias**. Si alguien la roba y también roba la copia,
puede leer las claves. Por eso el USB importa tanto.

## Qué necesito de ti (solo dos cosas)

1. **Un USB cualquiera.** Cualquier tamaño sirve: la llave pesa unos 2 KB. Lo mejor es tener **dos USB**
   y guardarlos en **dos sitios distintos** (por ejemplo, casa y otro lugar de confianza).
2. **El archivo de la llave PÚBLICA** (el candado), que sale del paso 4.

**Nunca necesito el USB ni la llave secreta.** El USB no se conecta al servidor.

## Paso a paso (unos 15 minutos)

### Paso 1: descargar la herramienta `age`

1. Abre esta página: <https://github.com/FiloSottile/age/releases/tag/v1.4.0>
2. Baja hasta "Assets" y pulsa **`age-v1.4.0-windows-amd64.zip`**.
3. Cuando termine, botón derecho sobre el archivo → **Extraer todo…** → elige la carpeta `C:\age`.
   Debes ver dentro `age.exe` y `age-keygen.exe`.

**Comprobar que no es falsa** (opcional pero recomendado). Abre PowerShell (tecla Windows, escribe
`powershell`, Enter) y pega:

```powershell
Get-FileHash $HOME\Downloads\age-v1.4.0-windows-amd64.zip -Algorithm SHA256 | Select -Expand Hash
```

Debe salir exactamente: `127128B0B996B289F83515CF623665C720260CBFBB3546FBF5954E5F50B7B45F`

### Paso 2: conectar el USB y ver su letra

Conecta el USB. Abre el Explorador de archivos y mira qué letra le toca (por ejemplo **E:**). En lo que
sigue, cambia `E:` por la tuya.

*Extra de seguridad (opcional):* pon contraseña al USB con Windows. Botón derecho sobre el USB →
**Activar BitLocker** → sigue las pantallas y elige una contraseña que no olvides. Si pierdes el USB,
nadie podrá leerlo.

### Paso 3: crear las dos llaves

En PowerShell:

```powershell
cd C:\age
.\age-keygen.exe -o E:\llave-secreta-novamoney.txt
```

Verás un aviso en inglés ("writing secret key to a world-readable file"): en un USB es normal, ignóralo.
Y una línea `Public key: age1pq1…` muy larga. **Ya existe tu llave secreta, en el USB.**

### Paso 4: sacar la llave pública (el candado) para dármela

```powershell
.\age-keygen.exe -y E:\llave-secreta-novamoney.txt > C:\Users\danie\redcripto\llave-publica-novamoney.txt
```

Ese archivo es **largo a propósito** (unos 1.960 caracteres): es normal, no intentes copiarla a mano.
Comprueba que NO contiene la parte secreta:

```powershell
Select-String -Path C:\Users\danie\redcripto\llave-publica-novamoney.txt -Pattern "SECRET"
```

Tiene que **no salir nada**. Entonces me escribes: **"ya está la llave pública"**.

### Paso 5: probar que la llave abre lo que cierra

Así sabes que todo funciona antes de fiarte de ello:

```powershell
"hola, esto es una prueba" | Out-File C:\age\prueba.txt -Encoding ascii
.\age.exe -R C:\Users\danie\redcripto\llave-publica-novamoney.txt -o C:\age\prueba.age C:\age\prueba.txt
.\age.exe -d -i E:\llave-secreta-novamoney.txt C:\age\prueba.age
```

La última línea debe escribir en pantalla: `hola, esto es una prueba`. Si sale, la llave funciona.

### Paso 6: la segunda copia

Copia el archivo `llave-secreta-novamoney.txt` a **otro USB** (copiar y pegar en el Explorador) y guárdalo
en **otro sitio**. Después borra el archivo de prueba: `Remove-Item C:\age\prueba.*`

## Reglas de oro

- **Nunca** mandes la llave secreta por WhatsApp, correo ni por este chat.
- **Nunca** la guardes en el servidor, en `.env`, en el repositorio ni en la nube.
- **Nunca** la subas a GitHub. El archivo de la llave pública sí puede estar en tu PC, pero tampoco lo
  subiré al repositorio.
- Dos USB, dos sitios. Si se pierden los dos, las copias cifradas dejan de poder abrirse.

## Qué haré yo después

1. Instalo `age` 1.4.0 en el servidor (con su huella verificada) y le doy **solo la llave pública**.
2. Cambio el backup diario para que cierre cada copia **también** con el candado nuevo (sin quitar el
   que ya hay, de momento).
3. Hago una copia, la bajo y te la paso para que la abras **con tu USB**: esa es la prueba de
   restauración (C3).
4. **Solo si tú me lo ordenas** y la prueba salió bien, retiramos las copias antiguas cifradas con el
   candado antiguo.

## Si algo sale raro

- *"age-keygen no se reconoce"*: estás en otra carpeta; escribe `cd C:\age` y vuelve a intentarlo.
- *La letra del USB no es E:*: cámbiala en los comandos.
- *No sale `hola, esto es una prueba`*: no sigas, dímelo y lo revisamos.
