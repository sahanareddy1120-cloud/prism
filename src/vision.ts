import {
  pipeline,
  env
} from "@huggingface/transformers";


// ============================================================
// PRISM LOCAL VISION AI
// ============================================================

// Allow Transformers.js to obtain the model files.
// Inference itself happens locally in the browser.
env.allowLocalModels = true;
env.allowRemoteModels = true;
env.useBrowserCache = true;


// ============================================================
// LOCAL ONNX RUNTIME
// ============================================================

const onnxBackend =
  env.backends.onnx as any;

onnxBackend.wasm =
  onnxBackend.wasm || {};

onnxBackend.wasm.wasmPaths =
  chrome.runtime.getURL("ort/");


// ============================================================
// TYPES
// ============================================================

export type VisionBox = {
  xmin: number;
  ymin: number;
  xmax: number;
  ymax: number;
};


export type VisionDetection = {
  label: string;
  score: number;
  box: VisionBox;
};


// ============================================================
// MODEL STATE
// ============================================================

let detector: any = null;

let loadingPromise:
  Promise<any> | null = null;


// ============================================================
// LOAD MODEL
// ============================================================

export async function loadVisionModel(): Promise<void> {

  if (detector) {
    return;
  }


  if (loadingPromise) {
    await loadingPromise;
    return;
  }


  loadingPromise = (async () => {

    console.log(
      "🤖 PRISM: Loading Local Vision AI..."
    );


    const hasWebGPU =
      typeof navigator !== "undefined" &&
      "gpu" in navigator;


    console.log(
      hasWebGPU
        ? "⚡ WebGPU detected."
        : "🧠 WebGPU unavailable; using WASM."
    );


    detector =
      await pipeline(
        "object-detection",
        "onnx-community/rtdetr_v2_r18vd-ONNX",
        {
          device:
            hasWebGPU
              ? "webgpu"
              : "wasm"
        }
      );


    console.log(
      "✅ PRISM Local Vision AI ready."
    );

  })();


  try {

    await loadingPromise;

  } catch (error) {

    loadingPromise = null;

    detector = null;

    console.error(
      "❌ Failed to load Local Vision AI:",
      error
    );

    throw error;
  }
}


// ============================================================
// ANALYZE IMAGE
// ============================================================

export async function analyzeImage(
  image:
    string |
    Blob |
    HTMLImageElement |
    HTMLCanvasElement
): Promise<VisionDetection[]> {

  await loadVisionModel();


  const start =
    performance.now();


  const result =
    await detector(
      image,
      {
        threshold: 0.25
      }
    );


  const latency =
    performance.now() - start;


  console.log(
    `🤖 Local Vision inference: ${
      latency.toFixed(1)
    } ms`
  );


  console.log(
    "📦 Raw vision result:",
    result
  );


  const detections:
    VisionDetection[] =
      (result || []).map(
        (item: any) => ({

          label:
            String(
              item.label ?? "unknown"
            ),

          score:
            Number(
              item.score ?? 0
            ),

          box: {

            xmin:
              Number(
                item.box?.xmin ?? 0
              ),

            ymin:
              Number(
                item.box?.ymin ?? 0
              ),

            xmax:
              Number(
                item.box?.xmax ?? 0
              ),

            ymax:
              Number(
                item.box?.ymax ?? 0
              )
          }
        })
      );


  console.log(
    "📦 Normalized detections:",
    detections
  );


  return detections;
}


// ============================================================
// CAPTURE CURRENT BROWSER TAB
// ============================================================

export async function captureCurrentTab():
  Promise<string> {

  console.log(
    "📸 Capturing current browser tab..."
  );


  const image =
    await chrome.tabs.captureVisibleTab(
      undefined,
      {
        format: "png"
      }
    );


  if (!image) {

    throw new Error(
      "Chrome returned an empty screenshot."
    );
  }


  console.log(
    "📸 Current tab screenshot captured."
  );


  return image;
}


// ============================================================
// RUN LOCAL VISION ON REAL SCREEN
// ============================================================

export async function runLocalVisionTest():
  Promise<VisionDetection[]> {

  console.log(
    "📸 Preparing real browser screen..."
  );


  const screenshot =
    await captureCurrentTab();


  console.log(
    "🤖 Sending screenshot to LOCAL Vision model..."
  );


  const detections =
    await analyzeImage(
      screenshot
    );


  console.log(
    "🔒 Screenshot remained inside the browser."
  );


  console.log(
    "🤖 Local Vision Results:",
    detections
  );


  return detections;
}