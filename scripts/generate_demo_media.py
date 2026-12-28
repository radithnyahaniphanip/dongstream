#!/usr/bin/env python3
"""
DongStream Demo Media Generator
Uses Pillow (PIL) + PyAV (libx264 + AAC) to synthesize:
  - 2 animated demo scenes (demo_donghua & demo_anime), ~12 seconds @ 24fps
  - 4 MP4 resolutions per scene: 360p, 480p, 720p, 1080p (faststart H.264/AAC)
  - Real HLS adaptive playlists + MPEG-TS (.ts) segments (demo_donghua_hls & demo_anime_hls)
  - Indonesian (Sub Indo) & English WebVTT subtitle files
"""

from __future__ import annotations

import math
import os
import shutil
import struct
from pathlib import Path

import av
from PIL import Image, ImageDraw, ImageEnhance, ImageFont

ROOT = Path(__file__).resolve().parent.parent
POSTERS_DIR = ROOT / "apps" / "web" / "public" / "assets" / "posters"
MEDIA_DIR = ROOT / "apps" / "web" / "public" / "assets" / "media"
SUBS_DIR = MEDIA_DIR / "subs"

FPS = 24
DURATION_SEC = 12
TOTAL_FRAMES = FPS * DURATION_SEC
SAMPLE_RATE = 44100

RESOLUTIONS = [
    ("360p", 640, 360, 450_000),
    ("480p", 854, 480, 800_000),
    ("720p", 1280, 720, 1_600_000),
    ("1080p", 1920, 1080, 2_800_000),
]

SCENES = [
    {
        "key": "demo_donghua",
        "title": "Langit Sembilan Pedang",
        "subtitle_tag": "Episode Demo • Donghua Xianxia",
        "images": ["banner_nine_heavens.jpg", "poster_jade_dragon.jpg"],
        "accent": (245, 166, 35),  # warm gold
        "freqs": [220.0, 277.18, 329.63, 440.0],  # A major dreamy cultivation chord
    },
    {
        "key": "demo_anime",
        "title": "Kaisar Api Abadi",
        "subtitle_tag": "Episode Demo • Action Fantasy",
        "images": ["banner_flame_emperor.jpg", "poster_mist_samurai.jpg"],
        "accent": (229, 57, 53),  # imperial crimson
        "freqs": [196.0, 233.08, 293.66, 392.0],  # G minor cinematic chord
    },
]

SUBTITLES = {
    "demo_donghua_id.vtt": """WEBVTT

00:00.500 --> 00:03.200
Langit di atas Puncak Sembilan Pedang mulai membara oleh qi emas...

00:03.400 --> 00:06.100
"Setelah sepuluh tahun bertapa, akhirnya segel pedang kuno telah terbuka."

00:06.300 --> 00:09.000
"Jika sekte iblis berani melangkah satu inci, pedang ini akan menjawab!"

00:09.200 --> 00:11.800
DongStream Demo • Coba ganti kualitas 360p–1080p, Server, dan Kecepatan.
""",
    "demo_donghua_en.vtt": """WEBVTT

00:00.500 --> 00:03.200
The skies above Nine Sword Peaks ignite with golden spiritual qi...

00:03.400 --> 00:06.100
"After ten years of cultivation, the ancient sword seal is finally broken."

00:06.300 --> 00:09.000
"Should the shadow sect step one inch closer, my blade shall answer!"

00:09.200 --> 00:11.800
DongStream Demo • Try switching 360p–1080p quality, Server, and Speed.
""",
    "demo_anime_id.vtt": """WEBVTT

00:00.500 --> 00:03.200
Abu vulkanik berterbangan saat kaisar muda membangkitkan api phoenix.

00:03.400 --> 00:06.100
"Warisan leluhur tak akan pernah padam selama tekad ini menyala."

00:06.300 --> 00:09.000
"Bersiaplah... pertempuran di Lembah Kabut dimulai malam ini!"

00:09.200 --> 00:11.800
DongStream Demo • Subtitle Indonesia aktif. Tekan C untuk menyalakan/mematikan.
""",
    "demo_anime_en.vtt": """WEBVTT

00:00.500 --> 00:03.200
Volcanic embers rise as the young emperor awakens the phoenix flame.

00:03.400 --> 00:06.100
"The ancestral legacy will never fade while this will remains burning."

00:06.300 --> 00:09.000
"Prepare yourselves... the battle of Mist Valley begins tonight!"

00:09.200 --> 00:11.800
DongStream Demo • English subtitle active. Press C to toggle captions.
""",
}


def find_font(size: int, bold: bool = False) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    candidates = [
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
    ]
    for path in candidates:
        if os.path.exists(path):
            return ImageFont.truetype(path, size=size)
    return ImageFont.load_default()


def cover_crop(img: Image.Image, target_w: int, target_h: int, zoom: float = 1.0, pan_x: float = 0.0, pan_y: float = 0.0) -> Image.Image:
    iw, ih = img.size
    target_ratio = target_w / target_h
    src_ratio = iw / ih

    if src_ratio > target_ratio:
        crop_h = ih / zoom
        crop_w = crop_h * target_ratio
    else:
        crop_w = iw / zoom
        crop_h = crop_w / target_ratio

    max_x = max(0.0, iw - crop_w)
    max_y = max(0.0, ih - crop_h)
    x0 = max(0.0, min(max_x, max_x * (0.5 + pan_x * 0.5)))
    y0 = max(0.0, min(max_y, max_y * (0.5 + pan_y * 0.5)))

    cropped = img.crop((x0, y0, x0 + crop_w, y0 + crop_h))
    return cropped.resize((target_w, target_h), Image.Resampling.BILINEAR)


def load_source_image(filename: str) -> Image.Image:
    path = POSTERS_DIR / filename
    if not path.exists():
        # Support .png fallback if copied with .png extension
        alt = POSTERS_DIR / Path(filename).with_suffix(".png").name
        if alt.exists():
            path = alt
        else:
            raise FileNotFoundError(f"Missing poster artwork: {path}")
    return Image.open(path).convert("RGB")


def generate_ambient_samples(freqs: list[float], total_samples: int) -> bytes:
    """Synthesize smooth stereo 16-bit PCM ambient chord with gentle shimmer."""
    buf = bytearray()
    for i in range(total_samples):
        t = i / SAMPLE_RATE
        # Smooth fade in/out envelope
        fade_in = min(1.0, t / 1.2)
        fade_out = min(1.0, (DURATION_SEC - t) / 1.5)
        env = max(0.0, fade_in * fade_out) * 0.16
        lfo = 0.78 + 0.22 * math.sin(2.0 * math.pi * 0.35 * t)
        val_l = 0.0
        val_r = 0.0
        for idx, f in enumerate(freqs):
            detune = 1.0 + (idx - 1.5) * 0.0022
            s1 = math.sin(2.0 * math.pi * f * t)
            s2 = math.sin(2.0 * math.pi * f * detune * t + idx * 0.7)
            val_l += s1 * (0.65 if idx % 2 == 0 else 0.45)
            val_r += s2 * (0.45 if idx % 2 == 0 else 0.65)
        sample_l = int(max(-32767, min(32767, (val_l / len(freqs)) * env * lfo * 32767)))
        sample_r = int(max(-32767, min(32767, (val_r / len(freqs)) * env * lfo * 32767)))
        buf.extend(struct.pack("<hh", sample_l, sample_r))
    return bytes(buf)


def encode_video_audio_frames(
    img_a: Image.Image,
    img_b: Image.Image,
    title: str,
    subtitle_tag: str,
    accent: tuple[int, int, int],
    freqs: list[float],
    width: int,
    height: int,
    bitrate: int,
    quality_label: str,
    out_path: Path,
) -> None:
    """Encode a faststart H.264/AAC MP4 file at the requested resolution."""
    out_path.parent.mkdir(parents=True, exist_ok=True)
    container = av.open(str(out_path), mode="w", options={"movflags": "+faststart"})

    vstream = container.add_stream("libx264", rate=FPS)
    vstream.width = width
    vstream.height = height
    vstream.pix_fmt = "yuv420p"
    vstream.bit_rate = bitrate
    vstream.options = {
        "preset": "ultrafast",
        "crf": "23" if width >= 1280 else "25",
        "g": str(FPS * 2),
        "keyint_min": str(FPS),
        "sc_threshold": "0",
        "profile": "high" if width >= 1280 else "main",
    }

    astream = container.add_stream("aac", rate=SAMPLE_RATE)
    astream.layout = "stereo"
    astream.bit_rate = 96_000

    scale = height / 720.0
    font_badge = find_font(max(13, int(20 * scale)), bold=True)
    font_title = find_font(max(16, int(34 * scale)), bold=True)
    font_sub = find_font(max(12, int(18 * scale)), bold=False)

    # Pre-build subtle top/bottom gradient scrim once per resolution
    scrim = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    scrim_draw = ImageDraw.Draw(scrim)
    top_h = int(height * 0.22)
    bot_h = int(height * 0.26)
    for y in range(top_h):
        alpha = int(135 * (1.0 - y / top_h) ** 1.5)
        scrim_draw.line([(0, y), (width, y)], fill=(8, 10, 15, alpha))
    for y in range(height - bot_h, height):
        t = (y - (height - bot_h)) / bot_h
        alpha = int(165 * t ** 1.4)
        scrim_draw.line([(0, y), (width, y)], fill=(8, 10, 15, alpha))

    # Precompute particle anchors for subtle glowing embers/qi specks
    particles = [
        ((i * 97) % 1000 / 1000.0, (i * 53) % 1000 / 1000.0, 0.03 + (i % 5) * 0.015, 2 + (i % 3))
        for i in range(18)
    ]

    half = TOTAL_FRAMES // 2
    crossfade = int(FPS * 1.2)

    for idx in range(TOTAL_FRAMES):
        p = idx / max(1, TOTAL_FRAMES - 1)
        if idx < half - crossfade // 2:
            local = idx / max(1, half)
            frame_rgb = cover_crop(img_a, width, height, zoom=1.02 + 0.10 * local, pan_x=-0.35 + 0.7 * local, pan_y=-0.12)
        elif idx >= half + crossfade // 2:
            local = (idx - half) / max(1, half)
            frame_rgb = cover_crop(img_b, width, height, zoom=1.12 - 0.10 * local, pan_x=0.3 - 0.6 * local, pan_y=0.05)
        else:
            alpha_blend = (idx - (half - crossfade // 2)) / max(1, crossfade)
            local_a = idx / max(1, half)
            local_b = max(0.0, (idx - half) / max(1, half))
            fa = cover_crop(img_a, width, height, zoom=1.02 + 0.10 * local_a, pan_x=-0.35 + 0.7 * local_a, pan_y=-0.12)
            fb = cover_crop(img_b, width, height, zoom=1.12 - 0.10 * local_b, pan_x=0.3 - 0.6 * local_b, pan_y=0.05)
            frame_rgb = Image.blend(fa, fb, alpha_blend)

        # Gentle breathing cinematic brightness curve
        if idx < 10:
            frame_rgb = ImageEnhance.Brightness(frame_rgb).enhance(idx / 10.0)
        elif idx > TOTAL_FRAMES - 10:
            frame_rgb = ImageEnhance.Brightness(frame_rgb).enhance((TOTAL_FRAMES - idx) / 10.0)

        frame_rgba = Image.alpha_composite(frame_rgb.convert("RGBA"), scrim)
        draw = ImageDraw.Draw(frame_rgba)

        # Subtle floating qi/ember particles
        for px, py, speed, radius in particles:
            cx = int(((px + 0.02 * math.sin(p * math.pi * 4 + px * 10)) % 1.0) * width)
            cy = int(((py - speed * idx / FPS) % 1.0) * height)
            r = max(1, int(radius * scale))
            draw.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(accent[0], accent[1], accent[2], 150))

        # Top-right resolution badge (makes quality switching visually obvious)
        badge_text = f"HD {quality_label}" if width >= 1280 else quality_label
        bw = int((112 if width >= 1280 else 72) * scale)
        bh = int(34 * scale)
        pad = int(24 * scale)
        draw.rounded_rectangle(
            [width - pad - bw, pad, width - pad, pad + bh],
            radius=int(8 * scale),
            fill=(11, 13, 18, 215),
            outline=(accent[0], accent[1], accent[2], 210),
            width=max(1, int(2 * scale)),
        )
        draw.text(
            (width - pad - bw // 2, pad + bh // 2),
            badge_text,
            font=font_badge,
            fill=(255, 255, 255, 255),
            anchor="mm",
        )

        # Top-left watermark
        draw.text(
            (pad, pad + bh // 2),
            f"DONGSTREAM  •  {width}×{height}",
            font=font_sub,
            fill=(235, 238, 245, 215),
            anchor="lm",
        )

        # Opening title card (first 3.2 seconds)
        if idx < int(FPS * 3.2):
            alpha_t = 255
            if idx < 12:
                alpha_t = int(255 * idx / 12)
            elif idx > int(FPS * 2.5):
                alpha_t = int(255 * max(0.0, (FPS * 3.2 - idx) / (FPS * 0.7)))
            draw.text(
                (pad, height - int(96 * scale)),
                title,
                font=font_title,
                fill=(255, 255, 255, alpha_t),
                anchor="lm",
            )
            draw.text(
                (pad, height - int(60 * scale)),
                subtitle_tag,
                font=font_sub,
                fill=(accent[0], accent[1], accent[2], alpha_t),
                anchor="lm",
            )

        # Subtle bottom progress rail inside the video frame
        bar_h = max(2, int(3 * scale))
        draw.rectangle([0, height - bar_h, int(width * p), height], fill=(accent[0], accent[1], accent[2], 220))

        video_frame = av.VideoFrame.from_image(frame_rgba.convert("RGB"))
        for packet in vstream.encode(video_frame):
            container.mux(packet)

    for packet in vstream.encode():
        container.mux(packet)

    # Encode stereo AAC audio from synthesized ambient PCM
    total_samples = SAMPLE_RATE * DURATION_SEC
    pcm = generate_ambient_samples(freqs, total_samples)
    chunk_samples = 1024
    bytes_per_sample = 4  # stereo s16le
    import numpy as np  # fallback check

    for offset in range(0, total_samples, chunk_samples):
        n = min(chunk_samples, total_samples - offset)
        chunk = pcm[offset * bytes_per_sample : (offset + n) * bytes_per_sample]
        if len(chunk) < n * bytes_per_sample:
            break
        aframe = av.AudioFrame(format="s16", layout="stereo", samples=n)
        aframe.sample_rate = SAMPLE_RATE
        aframe.planes[0].update(chunk)
        for packet in astream.encode(aframe):
            container.mux(packet)

    for packet in astream.encode():
        container.mux(packet)

    container.close()


def encode_audio_without_numpy(
    img_a: Image.Image,
    img_b: Image.Image,
    title: str,
    subtitle_tag: str,
    accent: tuple[int, int, int],
    freqs: list[float],
    width: int,
    height: int,
    bitrate: int,
    quality_label: str,
    out_path: Path,
) -> None:
    """Encode faststart H.264/AAC MP4 without external numpy dependency."""
    out_path.parent.mkdir(parents=True, exist_ok=True)
    container = av.open(str(out_path), mode="w", options={"movflags": "+faststart"})

    vstream = container.add_stream("libx264", rate=FPS)
    vstream.width = width
    vstream.height = height
    vstream.pix_fmt = "yuv420p"
    vstream.bit_rate = bitrate
    vstream.options = {
        "preset": "ultrafast",
        "crf": "23" if width >= 1280 else "25",
        "g": str(FPS * 2),
        "keyint_min": str(FPS),
        "sc_threshold": "0",
        "profile": "high" if width >= 1280 else "main",
    }

    astream = container.add_stream("aac", rate=SAMPLE_RATE)
    astream.layout = "stereo"
    astream.bit_rate = 96_000

    scale = height / 720.0
    font_badge = find_font(max(13, int(20 * scale)), bold=True)
    font_title = find_font(max(16, int(34 * scale)), bold=True)
    font_sub = find_font(max(12, int(18 * scale)), bold=False)

    scrim = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    scrim_draw = ImageDraw.Draw(scrim)
    top_h = int(height * 0.22)
    bot_h = int(height * 0.26)
    for y in range(top_h):
        alpha = int(135 * (1.0 - y / top_h) ** 1.5)
        scrim_draw.line([(0, y), (width, y)], fill=(8, 10, 15, alpha))
    for y in range(height - bot_h, height):
        t = (y - (height - bot_h)) / bot_h
        alpha = int(165 * t ** 1.4)
        scrim_draw.line([(0, y), (width, y)], fill=(8, 10, 15, alpha))

    particles = [
        ((i * 97) % 1000 / 1000.0, (i * 53) % 1000 / 1000.0, 0.03 + (i % 5) * 0.015, 2 + (i % 3))
        for i in range(18)
    ]

    half = TOTAL_FRAMES // 2
    crossfade = int(FPS * 1.2)

    for idx in range(TOTAL_FRAMES):
        p = idx / max(1, TOTAL_FRAMES - 1)
        if idx < half - crossfade // 2:
            local = idx / max(1, half)
            frame_rgb = cover_crop(img_a, width, height, zoom=1.02 + 0.10 * local, pan_x=-0.35 + 0.7 * local, pan_y=-0.12)
        elif idx >= half + crossfade // 2:
            local = (idx - half) / max(1, half)
            frame_rgb = cover_crop(img_b, width, height, zoom=1.12 - 0.10 * local, pan_x=0.3 - 0.6 * local, pan_y=0.05)
        else:
            alpha_blend = (idx - (half - crossfade // 2)) / max(1, crossfade)
            local_a = idx / max(1, half)
            local_b = max(0.0, (idx - half) / max(1, half))
            fa = cover_crop(img_a, width, height, zoom=1.02 + 0.10 * local_a, pan_x=-0.35 + 0.7 * local_a, pan_y=-0.12)
            fb = cover_crop(img_b, width, height, zoom=1.12 - 0.10 * local_b, pan_x=0.3 - 0.6 * local_b, pan_y=0.05)
            frame_rgb = Image.blend(fa, fb, alpha_blend)

        if idx < 10:
            frame_rgb = ImageEnhance.Brightness(frame_rgb).enhance(idx / 10.0)
        elif idx > TOTAL_FRAMES - 10:
            frame_rgb = ImageEnhance.Brightness(frame_rgb).enhance((TOTAL_FRAMES - idx) / 10.0)

        frame_rgba = Image.alpha_composite(frame_rgb.convert("RGBA"), scrim)
        draw = ImageDraw.Draw(frame_rgba)

        for px, py, speed, radius in particles:
            cx = int(((px + 0.02 * math.sin(p * math.pi * 4 + px * 10)) % 1.0) * width)
            cy = int(((py - speed * idx / FPS) % 1.0) * height)
            r = max(1, int(radius * scale))
            draw.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(accent[0], accent[1], accent[2], 150))

        badge_text = f"HD {quality_label}" if width >= 1280 else quality_label
        bw = int((112 if width >= 1280 else 72) * scale)
        bh = int(34 * scale)
        pad = int(24 * scale)
        draw.rounded_rectangle(
            [width - pad - bw, pad, width - pad, pad + bh],
            radius=int(8 * scale),
            fill=(11, 13, 18, 215),
            outline=(accent[0], accent[1], accent[2], 210),
            width=max(1, int(2 * scale)),
        )
        draw.text(
            (width - pad - bw // 2, pad + bh // 2),
            badge_text,
            font=font_badge,
            fill=(255, 255, 255, 255),
            anchor="mm",
        )

        draw.text(
            (pad, pad + bh // 2),
            f"DONGSTREAM  •  {width}×{height}",
            font=font_sub,
            fill=(235, 238, 245, 215),
            anchor="lm",
        )

        if idx < int(FPS * 3.2):
            alpha_t = 255
            if idx < 12:
                alpha_t = int(255 * idx / 12)
            elif idx > int(FPS * 2.5):
                alpha_t = int(255 * max(0.0, (FPS * 3.2 - idx) / (FPS * 0.7)))
            draw.text(
                (pad, height - int(96 * scale)),
                title,
                font=font_title,
                fill=(255, 255, 255, alpha_t),
                anchor="lm",
            )
            draw.text(
                (pad, height - int(60 * scale)),
                subtitle_tag,
                font=font_sub,
                fill=(accent[0], accent[1], accent[2], alpha_t),
                anchor="lm",
            )

        bar_h = max(2, int(3 * scale))
        draw.rectangle([0, height - bar_h, int(width * p), height], fill=(accent[0], accent[1], accent[2], 220))

        video_frame = av.VideoFrame.from_image(frame_rgba.convert("RGB"))
        for packet in vstream.encode(video_frame):
            container.mux(packet)

    for packet in vstream.encode():
        container.mux(packet)

    total_samples = SAMPLE_RATE * DURATION_SEC
    pcm = generate_ambient_samples(freqs, total_samples)
    chunk_samples = 1024
    bytes_per_sample = 4
    pts = 0
    for offset in range(0, total_samples, chunk_samples):
        n = min(chunk_samples, total_samples - offset)
        chunk = pcm[offset * bytes_per_sample : (offset + n) * bytes_per_sample]
        if len(chunk) < n * bytes_per_sample:
            break
        aframe = av.AudioFrame(format="s16", layout="stereo", samples=n)
        aframe.sample_rate = SAMPLE_RATE
        aframe.pts = pts
        pts += n
        aframe.planes[0].update(chunk)
        for packet in astream.encode(aframe):
            container.mux(packet)

    for packet in astream.encode():
        container.mux(packet)

    container.close()


def remux_mp4_to_hls_variant(mp4_path: Path, out_dir: Path, variant_name: str, segment_seconds: int = 4) -> tuple[str, int]:
    """Remux an MP4 into HLS MPEG-TS segments + playlist using PyAV's hls/mpegts muxer."""
    variant_dir = out_dir / variant_name
    variant_dir.mkdir(parents=True, exist_ok=True)
    playlist_path = variant_dir / f"{variant_name}.m3u8"

    inp = av.open(str(mp4_path), mode="r")
    in_v = inp.streams.video[0]
    in_a = inp.streams.audio[0] if inp.streams.audio else None

    out = av.open(
        str(playlist_path),
        mode="w",
        format="hls",
        options={
            "hls_time": str(segment_seconds),
            "hls_list_size": "0",
            "hls_playlist_type": "vod",
            "hls_segment_filename": str(variant_dir / "seg_%03d.ts"),
        },
    )
    out_v = out.add_stream_from_template(in_v)
    out_a = out.add_stream_from_template(in_a) if in_a else None

    for packet in inp.demux([s for s in (in_v, in_a) if s is not None]):
        if packet.dts is None:
            continue
        if packet.stream == in_v:
            packet.stream = out_v
            out.mux(packet)
        elif in_a and out_a and packet.stream == in_a:
            packet.stream = out_a
            out.mux(packet)

    out.close()
    inp.close()

    seg_files = sorted(variant_dir.glob("seg_*.ts"))
    return f"{variant_name}/{variant_name}.m3u8", len(seg_files)


def build_hls_bundle(scene_key: str) -> None:
    hls_dir = MEDIA_DIR / f"{scene_key}_hls"
    if hls_dir.exists():
        shutil.rmtree(hls_dir)
    hls_dir.mkdir(parents=True, exist_ok=True)

    v480_rel, n480 = remux_mp4_to_hls_variant(MEDIA_DIR / f"{scene_key}_480p.mp4", hls_dir, "480p")
    v720_rel, n720 = remux_mp4_to_hls_variant(MEDIA_DIR / f"{scene_key}_720p.mp4", hls_dir, "720p")

    master = (
        "#EXTM3U\n"
        "#EXT-X-VERSION:3\n"
        "#EXT-X-STREAM-INF:BANDWIDTH=900000,RESOLUTION=854x480,NAME=\"480p\"\n"
        f"{v480_rel}\n"
        "#EXT-X-STREAM-INF:BANDWIDTH=1800000,RESOLUTION=1280x720,NAME=\"720p\"\n"
        f"{v720_rel}\n"
    )
    (hls_dir / "master.m3u8").write_text(master, encoding="utf-8")
    print(f"  [HLS] {scene_key}_hls/master.m3u8 (480p: {n480} segs, 720p: {n720} segs)")


def main() -> None:
    MEDIA_DIR.mkdir(parents=True, exist_ok=True)
    SUBS_DIR.mkdir(parents=True, exist_ok=True)

    for sub_name, content in SUBTITLES.items():
        sub_path = SUBS_DIR / sub_name
        sub_path.write_text(content.strip() + "\n", encoding="utf-8")
        print(f"[SUB] Wrote {sub_path.relative_to(ROOT)} ({sub_path.stat().st_size} bytes)")

    for scene in SCENES:
        print(f"\n[SCENE] Rendering {scene['key']} ({scene['title']})...")
        img_a = load_source_image(scene["images"][0])
        img_b = load_source_image(scene["images"][1])
        for label, w, h, bitrate in RESOLUTIONS:
            out_path = MEDIA_DIR / f"{scene['key']}_{label}.mp4"
            encode_audio_without_numpy(
                img_a=img_a,
                img_b=img_b,
                title=scene["title"],
                subtitle_tag=scene["subtitle_tag"],
                accent=scene["accent"],
                freqs=scene["freqs"],
                width=w,
                height=h,
                bitrate=bitrate,
                quality_label=label,
                out_path=out_path,
            )
            size_kb = out_path.stat().st_size / 1024.0
            print(f"  [MP4] {out_path.name} ({w}x{h}) -> {size_kb:.1f} KB")

        build_hls_bundle(scene["key"])

    print("\nAll demo media assets generated successfully.")


if __name__ == "__main__":
    main()
