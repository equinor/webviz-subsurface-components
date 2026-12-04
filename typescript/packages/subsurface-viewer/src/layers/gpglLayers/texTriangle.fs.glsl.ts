export default `#version 300 es
#define SHADER_NAME texture-fragment-shader

uniform sampler2D valueTexture;
uniform sampler2D colormap;

in vec3 cameraPosition;

in vec4 vPosition;
in vec3 vNormal;
in vec2 vTexCoords;
in vec4 vColor;

out vec4 fragColor;

// Note about the use of isNanValue(value + triangles.pickRange[0])
// During development, isNanValue(value) fails to recognize NaN values correctly.
// Adding triangles.pickRange[0] helps to work around this issue, probably by forcing the GPU to perform
// an arithmetic operation that reveals the NaN correctly.

// Normalize the value to the range [0, 1]
float normalizeValue(float value) {
   if(isNanValue(value + triangles.pickRange[0])) {
      return value;
   }
   float range = triangles.colormapRange[1] - triangles.colormapRange[0];
   return range == 0.0 ? 0.5 : (value - triangles.colormapRange[0]) / range;
}

float normalizePickValue(float value) {
   if(isNanValue(value + triangles.pickRange[0])) {
      return value;
   }
   float range = triangles.pickRange[1] - triangles.pickRange[0];
   return range == 0.0 ? 0.5 : (value - triangles.pickRange[0]) / range;
}
   
vec4 valueColor(float value) {
   if(isNanValue(value + triangles.pickRange[0]) || value == triangles.undefinedValue) {
      return triangles.undefinedColor;
   }
   if(triangles.useClampColors) {
      if(value < triangles.clampRange[0]) {
         return triangles.lowClampColor;
      } else if(value > triangles.clampRange[1]) {
         return triangles.highClampColor;
      }
   }
   float normalizedValue = normalizeValue(value);
   // apply colormap
   return texture(colormap, vec2(normalizedValue, 0.0));
}

void main(void) {
   float value = texture(valueTexture, vTexCoords).r;
   vec4 colormapColor = valueColor(value);
   // Invisible texels must not occlude other sections, including during picking.
   if (colormapColor.a * vColor.a == 0.0) {
      discard;
   }

   //Picking pass.
   if (picking.isActive > 0.5 && !(picking.isAttribute > 0.5)) {
      float normalizedValue = normalizePickValue(value);
      fragColor = encodeNormalizedValueWithNaNToRGB(normalizedValue);
      return;
   }

   vec3 normal = vNormal;

   if (!triangles.smoothShading) {
      normal = normalize(cross(dFdx(vPosition.xyz), dFdy(vPosition.xyz)));
   }

   vec4 color = vColor;
   
   // Use two sided phong lighting. This has no effect if "material" property is not set.
   vec3 lightColor = lighting_getLightColor(color.rgb, cameraPosition, vPosition.xyz, normal);

   // multiply by colormap color and apply alpha
   fragColor = vec4(lightColor * colormapColor.rgb, colormapColor.a * vColor.a);
   DECKGL_FILTER_COLOR(fragColor, geometry);
}
`;
