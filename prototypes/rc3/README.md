# RC3 Phantom effect — desktop validation

Target API: cluster-render@0.9.4. This package is bench-only and contains no MGU installer or live vehicle integration.

Run `node test.js` for seven uniform/logic checks. Run `python egl_test.py` on a Linux host with Mesa EGL and software GLES support; it compiles and links the actual fragment shader, draws frames, and tests seven pixel-level properties. Both suites passed in the development environment (Mesa llvmpipe, OpenGL ES 3.2, GLSL ES 1.00 shader). This is not BMW GPU validation, a performance benchmark, or a safety certification.

Next: import the complete RC2 source and assets into version control, then integrate the GPU effects into the native parked-only prototype against the pinned API and test on the real renderer bench. Verify OEM warning visibility and fallback before any vehicle use. Do not install this package on the head unit.
