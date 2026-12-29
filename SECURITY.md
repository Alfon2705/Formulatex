# Política de seguridad

## Cómo avisar de una vulnerabilidad

Si encuentras un fallo de seguridad en Formulatex, **no abras un issue público**. Usa el apartado
*Security → Report a vulnerability* de este repositorio (avisos privados de GitHub) o escríbeme por
mensaje privado desde mi perfil de GitHub.

Intento responder en unos días. Gracias por avisar de forma responsable.

## Qué está dentro del alcance

- Exposición de la clave de la API o de otros secretos.
- Evasión de la validación o del límite de peticiones de `/api/ocr`.
- Fallos que permitan inyectar código en la interfaz (XSS).

## Cómo se protege la clave

`GEMINI_API_KEY` solo existe como variable de entorno del servidor y nunca se incluye en el código
que recibe el navegador. La integración continua falla si el bundle compilado contiene el nombre de la
variable o algo con forma de clave de Google. Más detalles en la sección *Seguridad* del [README](README.md).

## Si crees que una clave se ha filtrado

Revócala de inmediato en Google AI Studio, crea una nueva con cuota limitada y actualiza la variable
de entorno en el servidor.
