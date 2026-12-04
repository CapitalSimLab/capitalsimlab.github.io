"""Build the point clouds for the home page.

Usage:
    python scripts/build_points.py <work_dir> [--out data] [--preview preview.png]

<work_dir> holds rgb.png, alpha.png and depth.png from prep_source.py (kept outside this repository).
Writes data/vector-{0,1,2}.bin (90k + 160k + 300k points: the three density tiers are prefixes of one
shuffled sample), data/logos.bin (six logos, 12k points each, from scripts/logos.json) and data/manifest.json.

Binary layout, planar and little-endian: N*3 uint16 positions, N uint8 brightness, N uint8 flags.
Vector flags: bits 0-1 chunk, bits 2-4 kind (0 body, 1 hair, 2 lens, 3 frame, 4 pin, 5 lens glow).
Logo flags: bits 0-2 logo index, bit 3 outline.
"""
import argparse
import json
import os

import cv2
import numpy as np
from PIL import Image, ImageDraw

Image.MAX_IMAGE_PIXELS = None
HERE = os.path.dirname(os.path.abspath(__file__))
CHUNKS = [90_000, 160_000, 300_000]
LOGO_POINTS = 12_000
Z_SCALE = 0.6

# Hand-placed regions on the source portrait, in fractions of image width (x) and height (y).
LENSES = [  # cx, cy, rx (of width), ry (of width), rotation in degrees
    (0.4335, 0.4035, 0.0760, 0.0440, 4.5),
    (0.6290, 0.4170, 0.0705, 0.0425, 4.5),
]
HINGES = [(0.320, 0.358, 0.360, 0.397), (0.695, 0.390, 0.730, 0.424)]
BRIDGE = (0.500, 0.385, 0.565, 0.415)
TEMPLES = [((0.326, 0.377), (0.282, 0.385)), ((0.725, 0.407), (0.760, 0.414))]  # hinge -> over the ear
PIN = (0.815, 0.912, 0.985, 0.972)
MOUTH = (0.42, 0.545, 0.60, 0.605)
BODY = [  # face, ears, neck and everything below the shoulders; foreground outside it is hair
    (0.351, 0.288), (0.380, 0.241), (0.438, 0.213), (0.518, 0.204), (0.605, 0.211), (0.662, 0.232),
    (0.700, 0.278), (0.706, 0.353), (0.726, 0.399), (0.769, 0.418), (0.772, 0.469), (0.749, 0.520),
    (0.700, 0.541), (0.686, 0.585), (0.668, 0.594), (1.0, 0.696), (1.0, 1.0), (0.0, 1.0), (0.0, 0.761),
    (0.340, 0.599), (0.346, 0.557), (0.305, 0.506), (0.262, 0.501), (0.242, 0.445), (0.248, 0.394),
    (0.276, 0.376), (0.331, 0.371), (0.337, 0.325),
]


def norm(a, pct=99.0):
    return np.clip(a / (np.percentile(a, pct) + 1e-9), 0, 1)


def grad(a, sigma):
    b = cv2.GaussianBlur(a, (0, 0), sigma)
    return np.hypot(cv2.Sobel(b, cv2.CV_32F, 1, 0), cv2.Sobel(b, cv2.CV_32F, 0, 1))


def hilbert(x, y, bits):
    """Index of each (x, y) along a Hilbert curve over a 2^bits grid."""
    x, y = x.astype(np.int64), y.astype(np.int64)
    n = 1 << bits
    d = np.zeros_like(x)
    s = n >> 1
    while s:
        rx, ry = (x & s) > 0, (y & s) > 0
        d += s * s * ((3 * rx) ^ ry)
        flip = ~ry & rx
        x, y = np.where(flip, n - 1 - x, x), np.where(flip, n - 1 - y, y)
        x, y = np.where(~ry, y, x), np.where(~ry, x, y)
        s >>= 1
    return d


def box_mask(shape, box):
    h, w = shape
    m = np.zeros(shape, bool)
    m[int(box[1] * h):int(box[3] * h), int(box[0] * w):int(box[2] * w)] = True
    return m


def lens_field(shape, lens):
    """Superellipse distance: < 1 inside the lens."""
    h, w = shape
    cx, cy, rx, ry, rot = lens
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    x, y = xx - cx * w, yy - cy * h
    t = np.deg2rad(rot)
    u = (x * np.cos(t) + y * np.sin(t)) / (rx * w)
    v = (-x * np.sin(t) + y * np.cos(t)) / (ry * w)
    return (np.abs(u) ** 2.6 + np.abs(v) ** 2.6) ** (1 / 2.6)


def build_vector(work, rng):
    rgb = np.asarray(Image.open(os.path.join(work, "rgb.png")).convert("RGB"))
    alpha = np.asarray(Image.open(os.path.join(work, "alpha.png")).convert("L")).astype(np.float32) / 255
    depth = np.asarray(Image.open(os.path.join(work, "depth.png"))).astype(np.float32) / 65535
    h, w = alpha.shape
    lum = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY)
    lum_c = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8)).apply(lum).astype(np.float32) / 255
    lum = lum.astype(np.float32) / 255

    # regions
    lens = np.zeros((h, w), bool)
    frame = np.zeros((h, w), bool)
    for ln in LENSES:
        f = lens_field((h, w), ln)
        lens |= f < 0.97
        frame |= (f >= 0.97) & (f < 1.08)
    for b in HINGES:
        frame |= box_mask((h, w), b) & (lum > 0.35) & ~lens
    frame |= box_mask((h, w), BRIDGE) & (lum > 0.52) & ~lens
    pin = box_mask((h, w), PIN) & (lum > 0.30)
    mouth = box_mask((h, w), MOUTH)
    poly = Image.new("L", (w, h), 0)
    ImageDraw.Draw(poly).polygon([(x * w, y * h) for x, y in BODY], fill=255)
    hair = (np.asarray(poly) == 0) & (alpha > 0.02)

    # importance
    g_fine = norm(grad(lum, 1.5))
    g_coarse = norm(grad(lum, 12))
    g_depth = norm(grad(depth, 4))
    tips = norm(grad(alpha, 3))
    imp = 0.17 + 1.0 * g_fine ** 0.8 + 0.6 * g_coarse + 0.5 * g_depth + 0.7 * tips
    imp += 0.8 * lens + 1.5 * frame + 0.9 * pin + 0.6 * mouth * g_fine
    imp *= 0.3 + 0.7 * lum_c

    # dissolve toward the crop edges (hair at the top, the bust at the bottom)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    ss = lambda e0, e1, x: np.clip((x - e0) / (e1 - e0), 0, 1) ** 2 * (3 - 2 * np.clip((x - e0) / (e1 - e0), 0, 1))
    fade = ss(0, 0.035 * h, yy) * ss(0, 0.24 * h, h - 1 - yy) * ss(0, 0.05 * w, xx) * ss(0, 0.05 * w, w - 1 - xx)
    fade = np.where(pin, np.maximum(fade, 0.6), fade)  # the fish pin stays lit inside the dissolve
    weight = (alpha ** 1.5) * imp * (0.25 + 0.75 * fade)

    # Stratified importance sampling: walk the pixels along a Hilbert curve and take evenly spaced
    # steps through the cumulative weight, so points keep an even spacing instead of clumping.
    # Each chunk is sampled on its own, so every density tier is evenly spread.
    n = sum(CHUNKS)
    flat = weight.ravel()
    fg = np.flatnonzero(flat > 1e-6)
    walk = fg[np.argsort(hilbert(fg % w, fg // w, 13), kind="stable")]
    cdf = np.cumsum(flat[walk].astype(np.float64))
    steps = [(np.arange(c) + 0.5 + 0.7 * (rng.random(c) - 0.5)) / c * cdf[-1] for c in CHUNKS]
    idx = walk[np.minimum(np.searchsorted(cdf, np.concatenate(steps)), len(walk) - 1)]
    py, px = np.divmod(idx, w)
    fx = px + rng.random(n)
    fy = py + rng.random(n)

    d = depth[py, px]
    lo, hi = np.percentile(depth[alpha > 0.5], [1, 99])
    z = (np.clip((d - lo) / (hi - lo), -0.1, 1.1) - 0.5) * Z_SCALE
    x = (fx - w / 2) / (h / 2)
    y = (h / 2 - fy) / (h / 2)
    tone = np.clip(lum / np.percentile(lum[alpha > 0.5], 97), 0, 1) ** 1.3
    shade = np.clip(0.05 + 0.72 * tone + 0.5 * g_depth + 0.3 * g_fine + 0.25 * tips, 0, 1)
    b = shade[py, px] * fade[py, px] * np.clip(alpha[py, px] * 1.5, 0, 1)

    kind = np.zeros(n, np.uint8)
    kind[hair[py, px]] = 1
    kind[lens[py, px]] = 2
    kind[frame[py, px]] = 3
    kind[pin[py, px]] = 4

    # hair volume: push part of the hair into two layers behind the surface
    hm = kind == 1
    layer = rng.choice(3, n, p=[0.5, 0.3, 0.2]) * hm
    z -= layer * 0.045 + hm * np.abs(rng.normal(0, 0.012, n))
    x += (layer > 0) * rng.normal(0, 0.003, n)
    y += (layer > 0) * rng.normal(0, 0.003, n)
    b *= np.array([1.0, 0.7, 0.5])[layer]
    z[kind == 3] += 0.012  # frames sit just proud of the face

    # lens glow: a few large soft sprites, drawn by the same shader
    # temple arms: the portrait only shows the hinges, so run each arm back from its hinge to the ear,
    # receding and fading out, so it slips into the hair instead of stopping at it
    def world(u, v):
        dz = (np.clip((depth[int(v * h), int(u * w)] - lo) / (hi - lo), 0, 1) - 0.5) * Z_SCALE
        return np.array([(u * w - w / 2) / (h / 2), (h / 2 - v * h) / (h / 2), dz])

    ends = np.cumsum(CHUNKS)
    for end, c in zip(ends, CHUNKS):
        m = c // 180
        for s, (hinge, ear) in enumerate(TEMPLES):
            sl = slice(end - m * (s + 1), end - m * s)
            p0, p1 = world(*hinge), world(*ear)
            p1[2] = min(p1[2], p0[2]) - 0.16
            t = rng.random(m) ** 0.85
            half = 0.026 * (1 - t) + 0.006
            x[sl] = p0[0] + (p1[0] - p0[0]) * t + rng.normal(0, 0.0012, m)
            y[sl] = p0[1] + (p1[1] - p0[1]) * t + np.where(rng.random(m) < 0.7, rng.choice([-1.0, 1.0], m), rng.uniform(-1, 1, m)) * half
            z[sl] = p0[2] + (p1[2] - p0[2]) * t
            b[sl] = 0.7 * (1 - t) ** 1.6
            kind[sl] = 3

    li = np.flatnonzero(kind[:CHUNKS[0]] == 2)
    kind[li[:: max(1, len(li) // 120)][:120]] = 5

    chunk = np.repeat(np.arange(len(CHUNKS)), CHUNKS).astype(np.uint8)
    flags = chunk | (kind << 2)

    cx = float(np.mean([l[0] for l in LENSES]) * w - w / 2) / (h / 2)
    meta = dict(pivot=[round(cx, 4), -0.1, 0.0], head=[round(cx, 4), 0.2, 0.0])
    return np.stack([x, y, z], 1), b, flags, meta


def build_logos(rng):
    from svgpathtools import parse_path

    logos = json.load(open(os.path.join(HERE, "logos.json"), encoding="utf-8"))
    res = 1024
    pos, bri, flg = [], [], []
    for i, logo in enumerate(logos):
        path = parse_path(logo["d"])
        mask = np.zeros((res, res), np.uint8)
        lines = []
        for sub in path.continuous_subpaths():
            pts = []
            for seg in sub:
                k = 2 if type(seg).__name__ == "Line" else 48
                pts += [seg.point(t) for t in np.linspace(0, 1, k, endpoint=False)]
            pts.append(sub[-1].end)
            p = np.array([[c.real, c.imag] for c in pts])
            lines.append(np.vstack([p, p[:1]]))
            m = Image.new("L", (res, res), 0)
            ImageDraw.Draw(m).polygon([tuple(q) for q in p * res / 24], fill=1)
            mask ^= np.asarray(m)  # even-odd fill
        n_edge = int(LOGO_POINTS * 0.45)
        n_fill = LOGO_POINTS - n_edge
        # outline: uniform by arc length along every subpath
        seg_a = np.vstack([l[:-1] for l in lines])
        seg_b = np.vstack([l[1:] for l in lines])
        cum = np.cumsum(np.linalg.norm(seg_b - seg_a, axis=1))
        s = (np.arange(n_edge) + rng.random(n_edge)) / n_edge * cum[-1]
        j = np.searchsorted(cum, s)
        t = rng.random(n_edge)[:, None]
        e = seg_a[j] + (seg_b[j] - seg_a[j]) * t
        ez = np.where(rng.random(n_edge) < 0.6, rng.choice([-1.0, 1.0], n_edge), rng.uniform(-1, 1, n_edge))
        # fill: a jittered grid, so the faces are evenly covered
        step = np.sqrt(mask.sum() / (n_fill * 1.08))
        gy, gx = np.mgrid[0:res:step, 0:res:step]
        g = np.stack([gx.ravel(), gy.ravel()], 1) + rng.uniform(0.15, 0.85, (gx.size, 2)) * step
        g = g[mask[np.clip(g[:, 1].astype(int), 0, res - 1), np.clip(g[:, 0].astype(int), 0, res - 1)] > 0]
        g = g[rng.permutation(len(g))]
        g = np.vstack([g, g[: max(0, n_fill - len(g))]])[:n_fill]
        f = g * 24 / res
        fz = rng.choice([-1.0, 1.0], n_fill, p=[0.35, 0.65])
        xy = np.vstack([e, f])
        p3 = np.stack([(xy[:, 0] - 12) / 12, (12 - xy[:, 1]) / 12, np.concatenate([ez, fz])], 1)
        pos.append(p3)
        bri.append(np.concatenate([np.full(n_edge, 1.0), np.full(n_fill, 0.42)]))
        flg.append(np.concatenate([np.full(n_edge, i | 8), np.full(n_fill, i)]).astype(np.uint8))
    return np.vstack(pos), np.concatenate(bri), np.concatenate(flg)


def quantize(pos, lo, size):
    return np.clip(np.round((pos - lo) / size * 65535), 0, 65535).astype("<u2")


def write_bin(path, q, b, flags):
    with open(path, "wb") as f:
        f.write(q.tobytes())
        f.write(np.clip(np.round(b * 255), 0, 255).astype(np.uint8).tobytes())
        f.write(flags.astype(np.uint8).tobytes())


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("work")
    ap.add_argument("--out", default=os.path.join(HERE, "..", "data"))
    ap.add_argument("--preview")
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    rng = np.random.default_rng(7)

    pos, b, flags, meta = build_vector(a.work, rng)
    lo = pos.min(0)
    size = pos.max(0) - lo
    q = quantize(pos, lo, size)
    chunks, start = [], 0
    for i, n in enumerate(CHUNKS):
        name = f"vector-{i}.bin"
        write_bin(os.path.join(a.out, name), q[start:start + n], b[start:start + n], flags[start:start + n])
        chunks.append(dict(file=name, count=n))
        start += n

    lpos, lb, lf = build_logos(rng)
    write_bin(os.path.join(a.out, "logos.bin"), quantize(lpos, -1.0, 2.0), lb, lf)

    manifest = dict(
        vector=dict(chunks=chunks, min=[round(float(v), 5) for v in lo], size=[round(float(v), 5) for v in size],
                    pivot=meta["pivot"]),
        logos=dict(file="logos.bin", count=len(lb), center=meta["head"]),
    )
    with open(os.path.join(a.out, "manifest.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=1)
        f.write("\n")

    if a.preview:
        s = 1400
        img = np.zeros((s, int(s * 0.85), 3), np.float32)
        col = np.array([[243, 234, 216], [243, 234, 216], [255, 179, 71], [255, 204, 128], [255, 199, 107], [0, 0, 0]])
        u = ((pos[:, 0] + 0.85) / 2 * s).astype(int).clip(0, img.shape[1] - 1)
        v = ((1 - pos[:, 1]) / 2 * s).astype(int).clip(0, s - 1)
        kind = (flags >> 2) & 7
        np.add.at(img, (v, u), col[kind] / 255 * b[:, None] * 0.6)
        Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8)).save(a.preview)
        lp = np.zeros((300, 1800, 3), np.float32)
        i = (lf & 7).astype(int)
        np.add.at(lp, (((1 - lpos[:, 1]) / 2 * 280 + 10).astype(int), ((lpos[:, 0] + 1) / 2 * 280 + 10 + i * 300).astype(int)),
                  lb[:, None] * 0.7)
        Image.fromarray((np.clip(lp, 0, 1) * 255).astype(np.uint8)).save(a.preview.replace(".png", "_logos.png"))
    print(json.dumps(manifest))


if __name__ == "__main__":
    main()
