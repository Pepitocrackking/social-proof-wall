/** Avisos que sobreviven a un redirect. La cookie solo lleva la clave; el texto sale de aquí. */
export const FLASH = {
  login: ["success", "¡Bienvenido! Sesión iniciada."],
  signup: ["success", "¡Cuenta creada! Configura tu negocio."],
  logout: ["info", "Sesión cerrada. ¡Hasta pronto!"],
  org: ["success", "¡Organización creada!"],
  space: ["success", "¡Space creado! Ya puedes generar enlaces."],
  demo: ["success", "Enlace de un solo uso creado. ¡Escribe tu reseña!"],
} as const;
export type FlashKey = keyof typeof FLASH;
