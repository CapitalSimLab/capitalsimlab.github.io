"""Prepare the source portrait for build_points.py: working-size RGB, alpha matte, depth map.

Usage:
    python scripts/prep_source.py <upscaled_portrait.png> <work_dir> --matting <BiRefNet.onnx>

Writes <work_dir>/rgb.png, alpha.png (8-bit) and depth.png (16-bit, larger = nearer).
The source image and the work dir stay outside this repository.
"""
import argparse
import os

import numpy as np
from PIL import Image

Image.MAX_IMAGE_PIXELS = None


def matte(img, onnx_path):
    import onnxruntime as ort

    sess = ort.InferenceSession(onnx_path, providers=["CPUExecutionProvider"])
    inp = sess.get_inputs()[0]
    h, w = [d if isinstance(d, int) else 1024 for d in inp.shape[2:]]
    x = np.asarray(img.resize((w, h), Image.LANCZOS), dtype=np.float32) / 255.0
    x = (x - [0.485, 0.456, 0.406]) / [0.229, 0.224, 0.225]
    x = x.transpose(2, 0, 1)[None].astype(np.float32)
    y = sess.run(None, {inp.name: x})[-1][0, 0]
    if y.min() < 0 or y.max() > 1:
        y = 1.0 / (1.0 + np.exp(-y))
    a = Image.fromarray((np.clip(y, 0, 1) * 255).astype(np.uint8))
    return a.resize(img.size, Image.LANCZOS)


def depth(img, long_side):
    import torch
    from transformers import AutoModelForDepthEstimation

    model = AutoModelForDepthEstimation.from_pretrained("depth-anything/Depth-Anything-V2-Large-hf").eval()
    s = long_side / max(img.size)
    w = max(14, round(img.width * s / 14) * 14)
    h = max(14, round(img.height * s / 14) * 14)
    x = np.asarray(img.resize((w, h), Image.BICUBIC), dtype=np.float32) / 255.0
    x = (x - [0.485, 0.456, 0.406]) / [0.229, 0.224, 0.225]
    x = torch.from_numpy(x.transpose(2, 0, 1)[None].astype(np.float32))
    with torch.no_grad():
        d = model(pixel_values=x).predicted_depth[0].numpy()
    d = (d - d.min()) / (d.max() - d.min() + 1e-9)
    im = Image.fromarray((d * 65535).astype(np.uint16))
    return im.resize(img.size, Image.BICUBIC)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("src")
    ap.add_argument("work")
    ap.add_argument("--matting", required=True, help="BiRefNet ONNX file")
    ap.add_argument("--work-height", type=int, default=4608)
    ap.add_argument("--depth-side", type=int, default=1022)
    a = ap.parse_args()
    os.makedirs(a.work, exist_ok=True)

    src = Image.open(a.src).convert("RGB")
    s = a.work_height / src.height
    rgb = src.resize((round(src.width * s), a.work_height), Image.LANCZOS)
    rgb.save(os.path.join(a.work, "rgb.png"))
    print("rgb", rgb.size, flush=True)
    matte(rgb, a.matting).save(os.path.join(a.work, "alpha.png"))
    print("alpha done", flush=True)
    depth(rgb, a.depth_side).save(os.path.join(a.work, "depth.png"))
    print("depth done", flush=True)


if __name__ == "__main__":
    main()
