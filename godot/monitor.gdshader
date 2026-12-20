shader_type spatial;
// Trazados de los monitores: una línea de barrido recorre la pantalla y deja la curva apagándose detrás,
// como en un monitor de verdad. Cada monitor lleva su propia fase, según dónde esté.
uniform vec4 tint : source_color = vec4(0.3, 0.98, 0.77, 1.0);
uniform float glow = 0.6;
uniform float speed = 0.24;
varying float across;
varying float phase;
void vertex() {
	across = (VERTEX.x + 0.277) / 0.554;
	phase = fract(MODEL_MATRIX[3].x * 0.173 + MODEL_MATRIX[3].z * 0.291);
}
void fragment() {
	float cursor = fract(TIME * speed + phase);
	float behind = fract(cursor - across);
	if (speed > 0.0 && behind > 0.94) discard;
	float k = speed > 0.0 ? 1.0 - 0.8 * behind : 1.0;
	ALBEDO = tint.rgb * k;
	EMISSION = tint.rgb * glow * k;
}
