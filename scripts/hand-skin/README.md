# Animated surface source
The closed surface, color, shader and nail shape are original procedural artwork
for Mapa Clínico. There is no patient capture or third-party hand model in this
surface. It is an illustration, not patient-specific or diagnostic anatomy.
To regenerate from the neutral articulated skeleton, use Python with numpy,
scipy and scikit-image and Node.js version 22.13 or later:
`node scripts/hand-skin/rest.mjs | python scripts/hand-skin/generate.py`
The mesh is indexed and bound to the existing animated bones in the browser.
Cross-sectional and atlas modes still use their separate original meshes.
