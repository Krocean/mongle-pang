// three.js에서 게임이 실제로 쓰는 것만 골라 내보내는 진입점.
// 다시 만들기: node tools/build-vendor.mjs  (three, esbuild가 설치된 폴더에서)
export {
  WebGLRenderer, WebGLRenderTarget, Scene, PerspectiveCamera, OrthographicCamera,
  Group, Object3D, Mesh, InstancedMesh, Points,
  BufferGeometry, InstancedBufferGeometry, BufferAttribute, InstancedBufferAttribute,
  Float32BufferAttribute, Uint16BufferAttribute, Uint32BufferAttribute,
  ShaderMaterial, RawShaderMaterial, MeshBasicMaterial,
  PlaneGeometry, SphereGeometry, CylinderGeometry, BoxGeometry, TorusGeometry,
  IcosahedronGeometry, LatheGeometry, CapsuleGeometry, ConeGeometry, CircleGeometry,
  TubeGeometry, CatmullRomCurve3, ExtrudeGeometry, Shape, Path,
  Vector2, Vector3, Vector4, Color, Matrix3, Matrix4, Quaternion, Euler,
  Raycaster, Plane, Ray, Sphere, Box3, Texture, CanvasTexture, DataTexture, Data3DTexture, DepthTexture, FramebufferTexture,
  ColorManagement, MathUtils,
  LinearSRGBColorSpace, SRGBColorSpace, NoColorSpace,
  FrontSide, BackSide, DoubleSide,
  NormalBlending, AdditiveBlending, MultiplyBlending, CustomBlending, NoBlending,
  AddEquation, SrcAlphaFactor, OneMinusSrcAlphaFactor, OneFactor, ZeroFactor, DstColorFactor, SrcColorFactor,
  LinearFilter, NearestFilter, LinearMipmapLinearFilter, ClampToEdgeWrapping, RepeatWrapping,
  RGBAFormat, RedFormat, UnsignedByteType, UnsignedIntType, AlwaysDepth, FloatType, HalfFloatType,
  DynamicDrawUsage, StaticDrawUsage,
} from 'three';
