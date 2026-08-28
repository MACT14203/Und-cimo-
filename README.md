# Brinca Crew

Juego arcade de correr y brincar obstáculos, hecho en HTML5 + Canvas.
Cuatro corredores —**Lemuel, Diego, William y Pablo**—, cuatro escenarios en pixel art
y un poder distinto para cada personaje.

![Brinca Crew](assets/logo.png)

## Jugar

Abre `index.html` en cualquier navegador, o publícalo en GitHub Pages (ver abajo).
Se juega **en horizontal**: en teléfono o tableta aparece un aviso para girar el equipo.

### Controles

| Acción | Teclado | Táctil |
|---|---|---|
| Brincar | `Espacio` / `↑` / `W` | botón ▲ o tocar la pantalla |
| Agacharse | `↓` / `S` | botón ▼ (mantener) |
| Poder | `X` | botón X |
| Pausa | `P` / `Esc` | botón `II` |
| Sonido | `M` | botón ♪ |

### Personajes y poderes

Todos los poderes dan invulnerabilidad mientras duran; la barra se carga con el tiempo
y más rápido si recoges monedas.

| Personaje | Poder | Efecto extra |
|---|---|---|
| Lemuel | Escudo de Fuego | destruye los obstáculos que toca |
| Diego | Modo Turbo | cámara lenta |
| William | Fantasma | atraviesa todo |
| Pablo | Imán de Puntos | atrae monedas y duplica puntos |

### Escenarios

Calle urbana · Escuela · Backrooms · Playa

La dificultad sube sola: la velocidad aumenta con los puntos, los obstáculos aparecen
más seguido, después de 500 puntos salen obstáculos voladores (hay que agacharse) y
desde el nivel 4 salen en parejas. La música 8-bit acelera su tempo con cada nivel.

## Publicar en GitHub Pages

1. Crea un repositorio nuevo (por ejemplo `brinca-crew`) y sube **el contenido de esta carpeta**
   (que `index.html` quede en la raíz del repositorio).
2. En GitHub: **Settings → Pages → Source: Deploy from a branch**, rama `main`, carpeta `/ (root)`.
3. En un minuto el juego queda en `https://TU-USUARIO.github.io/brinca-crew/`.

Ese enlace se abre igual en teléfono, tableta y computadora. En el teléfono se puede
"Añadir a la pantalla de inicio" y abre a pantalla completa en horizontal.

## Estructura

```
index.html              página del juego
css/style.css           estilos, menú arcade y adaptación a pantalla
js/assets.js            rutas de las imágenes
js/game.js              motor del juego, audio 8-bit y tabla de récords
assets/sprites/         12 sprites (4 personajes × parado, brincando, agachado)
assets/bg/              4 fondos
assets/logo.png         logo
assets/icons/           iconos para instalar en el teléfono
manifest.webmanifest    datos para instalarlo como app
```

## Notas

- Los récords se guardan en el navegador de cada jugador (`localStorage`), no en un servidor.
- La música y los efectos se generan con la Web Audio API: no hay archivos de sonido.
- El audio empieza después del primer toque o tecla, por las reglas de los navegadores.

Arte de los personajes y fondos: Miguel Ángel Cruz Torres.
