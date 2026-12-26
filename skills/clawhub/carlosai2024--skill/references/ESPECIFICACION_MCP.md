# Especificación propuesta para un MCP de Visual Engineering

Este documento describe una arquitectura sugerida. No representa un servidor ya implementado ni garantiza que el cliente MCP admita todas las operaciones.

## 1. Objetivo
Exponer herramientas que permitan a un asistente transformar una especificación visual validada en diagramas y archivos gráficos.

## 2. Herramientas sugeridas

### `generate_diagram`
Genera un diagrama estructurado.

Entrada propuesta:
- `diagram_type`: flowchart | mindmap | concept_map | sequence | org_chart | swimlane | architecture | decision_tree | timeline
- `title`: título
- `nodes`: nodos con identificador, etiqueta, tipo y metadatos
- `edges`: relaciones con origen, destino, etiqueta y dirección
- `style`: tema, paleta y tipografía
- `layout`: orientación y configuración
- `output_format`: svg | png | pdf | mermaid

Salida propuesta:
- estado;
- identificador de recurso;
- formato;
- contenido o ubicación del archivo;
- advertencias de validación.

### `generate_infographic`
Compone una infografía editorial a partir de secciones.

Entrada propuesta:
- `title`;
- `subtitle`;
- `sections`;
- `key_message`;
- `sources`;
- `canvas`;
- `style`;
- `output_format`.

Salida propuesta:
- estado;
- archivo;
- dimensiones;
- advertencias de legibilidad y desbordamiento.

### `render_chart`
Construye un gráfico estadístico.

Entrada propuesta:
- `chart_type`;
- `data`;
- `x_field`;
- `series`;
- `units`;
- `scale`;
- `title`;
- `source`;
- `output_format`.

Debe validar tipos de datos, valores faltantes y consistencia de unidades. No debe inferir datos faltantes.

### `export_asset`
Exporta un recurso ya generado a un formato compatible.

Entrada propuesta:
- `asset_id`;
- `format`;
- `width`;
- `height`;
- `dpi`.

### `inspect_asset`
Devuelve metadatos y advertencias sobre un recurso generado.

Entrada propuesta:
- `asset_id`.

## 3. Requisitos técnicos recomendados
- Validación de esquemas de entrada.
- Límites de tamaño y complejidad.
- Manejo de errores explícito.
- Identificadores únicos de recursos.
- Separación entre generación, inspección y exportación.
- Protección de claves y credenciales.
- No ejecutar código arbitrario recibido del usuario.
- Registro mínimo de operaciones sin almacenar contenido sensible innecesario.
- Exportación vectorial cuando sea posible.
- Pruebas con diagramas pequeños, medianos y complejos.

## 4. Motor gráfico posible
- SVG: composición vectorial y control fino.
- Mermaid: diagramas declarativos rápidos.
- Graphviz: grafos y jerarquías.
- Python: procesamiento de datos, gráficos y automatización.
- HTML/CSS: composición editorial y renderizado web.
- LibreOffice u otra herramienta compatible: conversión a PDF/PPTX, sujeta a validación.

## 5. Flujo de ejecución
1. La Skill interpreta el encargo y produce una especificación.
2. El asistente valida la especificación.
3. El MCP recibe parámetros estructurados.
4. El motor genera el recurso.
5. El MCP devuelve el identificador y metadatos.
6. El asistente inspecciona y solicita correcciones si corresponde.
7. Se exporta el formato final.
8. Se entrega el archivo y se declaran las limitaciones.

## 6. Principio de seguridad
No insertar API keys en la Skill ni en los archivos de ejemplo. Las credenciales se configuran en el entorno seguro donde se ejecuta el servidor MCP.
