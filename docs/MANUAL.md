# Manual de Arquitectura y Contexto: Plataforma de Prueba Social y Reseñas Verificadas ("Wall of Love")

## 1. Contexto del Fundador y Visión del Proyecto
* **Perfil del Desarrollador:** Orlando Guerra, Ingeniero de Sistemas y Desarrollador Full Stack con dominio de APIs de alta velocidad en Go, frontends optimizados con Astro/React/Next.js y arquitecturas multi-tenant en Supabase.
* **Visión Comercial:** Construir un Micro-SaaS ágil, altamente visual y orientado a conversión que resuelva un dolor universal en ventas digitales: generar confianza inmediata. Este proyecto demostrará capacidad para crear plataformas SaaS listas para alto tráfico y servirá además para recolectar y exhibir los testimonios de los clientes de la agencia de Orlando.
* **Propuesta de Valor:** Permitir a cualquier negocio enviar un enlace mágico a sus clientes tras finalizar un proyecto o compra para recolectar reseñas verificadas (texto, calificación por estrellas y fotografía/logo) en menos de 30 segundos, moderarlas desde un panel y embeberlas en cualquier web mediante un carrusel o muro responsivo.

---

## 2. Estrategias de Arquitectura y Rendimiento
1. **Separación entre Panel Admin y Edge API de Lectura:** El panel de administración y moderación corre en Next.js, mientras que el endpoint público que sirve los testimonios embebidos (`GET /v1/widgets/:space_slug`) puede implementarse en **Go** (o Edge Functions con caché agresivo) para garantizar respuestas en menos de 20 ms sin impactar el rendimiento SEO de las webs donde se instale.
2. **Script Embebible Autocontenido (`embed.js`):** Un script ligero sin dependencias externas que inyecta un `<iframe>` autoajustable o Shadow DOM con soporte para modo claro/oscuro y distintos layouts (Grid Muro de Amor, Carrusel horizontal, Badge flotante).
3. **Flujo de Recolección Sin Fricción:** El cliente final recibe un enlace (`/r/:space_slug`) personalizado con el branding de la empresa, responde 2 preguntas guía opcionales, deja su valoración, sube su avatar/empresa y envía sin necesidad de registrarse.
4. **Moderación y Etiquetado por Categoría:** El dueño del espacio aprueba o archiva reseñas con un clic y puede etiquetarlas (ej. *"Desarrollo Web"*, *"Integración ERP"*, *"Soporte"*) para mostrar testimonios específicos según la página de destino.

---

## 3. Stack Tecnológico Definido
* **Dashboard SaaS y Formulario Público (`apps/web`):** Next.js (App Router) o Astro + React, TypeScript, Tailwind CSS.
* **Microservicio de Entrega de Widgets (`apps/widget-api`):** Go (Fiber o Chi) con caché en memoria / headers `Cache-Control` para servir JSON de reseñas aprobadas a máxima velocidad.
* **Widget Embebible (`packages/embed-script`):** TypeScript vanilla compilado a `embed.js` (< 15 KB).
* **Base de Datos y Storage (`Supabase`):** PostgreSQL con **RLS** por espacio/organización y Supabase Storage para avatares y logotipos optimizados.

---

## 4. Estructura de Carpetas Sugerida
```text
social-proof-wall/
├── apps/
│   ├── web/                  # Panel SaaS (Moderación, Personalización) + Form público
│   └── widget-api/           # API de alta velocidad en Go para servir widgets
├── packages/
│   └── embed-script/         # Script ligero <script> para incrustar en webs externas
├── supabase/
│   └── migrations/           # Tablas spaces, testimonials, tags y políticas RLS
└── docker-compose.yml
```

---

## 5. Modelo de Datos Base (PostgreSQL / Supabase)
```sql
CREATE TABLE spaces (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL,
  name TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  logo_url TEXT,
  headline TEXT DEFAULT 'Cuéntanos tu experiencia trabajando con nosotros',
  questions JSONB DEFAULT '["¿Qué problema te ayudamos a resolver?", "¿Recomendarías nuestro servicio?"]',
  brand_color TEXT DEFAULT '#0f172a',
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE testimonials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  space_id UUID REFERENCES spaces(id) ON DELETE CASCADE,
  author_name TEXT NOT NULL,
  author_role TEXT, -- ej: Gerente de Operaciones
  author_company TEXT,
  author_avatar_url TEXT,
  rating INT CHECK (rating >= 1 AND rating <= 5) DEFAULT 5,
  content TEXT NOT NULL,
  tags TEXT[] DEFAULT '{}',
  status TEXT DEFAULT 'pending', -- 'pending' | 'approved' | 'archived'
  is_featured BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_testimonials_approved ON testimonials(space_id, status) WHERE status = 'approved';
```

---

## 6. Características Clave para el Portafolio
* **Personalizador Visual en Tiempo Real:** Permite cambiar entre vista *Grid (Masonry)*, *Carrusel* y *Tarjeta Destacada*, alternar tema oscuro/claro, ajustar bordes y copiar el código HTML de inserción al instante.
* **Demo Interactiva Completa:** Permite al visitante enviar un testimonio real de prueba en el formulario público, aprobarlo en el panel de moderación y verlo aparecer automáticamente en el muro embebido.

---

## 7. Preguntas que el Agente debe hacer al Usuario antes de Codificar
1. ¿Quieres incluir el microservicio de lectura rápida en **Go** (`apps/widget-api`) dentro del monorepo para destacar tu experiencia en Go dentro de este proyecto?
2. Además de reseñas en texto y estrellas, ¿deseas habilitar la opción de subir una **imagen de evidencia / captura de proyecto** o grabar/subir un video corto en el futuro?
3. ¿Qué estilos de widget quieres incluir en la primera versión (ej. **Muro Masonry**, **Carrusel horizontal** y **Badge compacto de puntuación promedio**)?
4. ¿Deseas agregar importación manual de reseñas existentes (ej. copiar una reseña que un cliente te dejó por WhatsApp o Google Maps y marcarla como verificada)?