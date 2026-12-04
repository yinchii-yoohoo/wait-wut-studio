# Fuselage v2: profile curves measured from side-on A320 photos (door height 1.85 m as scale),
# d = metres from the nose tip, z = metres from the fuselage centre line.
import math
from mathutils import Vector

def pchip(xs, ys):
    """monotone cubic interpolation (no overshoot)"""
    n = len(xs); h = [xs[i + 1] - xs[i] for i in range(n - 1)]
    dl = [(ys[i + 1] - ys[i]) / h[i] for i in range(n - 1)]
    m = [0.0] * n
    m[0], m[-1] = dl[0], dl[-1]
    for i in range(1, n - 1):
        if dl[i - 1] * dl[i] <= 0: m[i] = 0.0
        else:
            w1, w2 = 2 * h[i] + h[i - 1], h[i] + 2 * h[i - 1]
            m[i] = (w1 + w2) / (w1 / dl[i - 1] + w2 / dl[i])
    def f(x):
        if x <= xs[0]: return ys[0]
        if x >= xs[-1]: return ys[-1]
        i = max(k for k in range(n - 1) if xs[k] <= x)
        t = (x - xs[i]) / h[i]
        h00, h10, h01, h11 = 2*t**3 - 3*t**2 + 1, t**3 - 2*t**2 + t, -2*t**3 + 3*t**2, t**3 - t**2
        return h00 * ys[i] + h10 * h[i] * m[i] + h01 * ys[i + 1] + h11 * h[i] * m[i + 1]
    return f

LEN = 37.57
TOP = pchip([0, 0.12, 0.35, 0.65, 1.42, 2.05, 3.44, 4.84, 6.47, 31.0, 31.93, 34.39, 36.5, 37.57],
            [-0.38, -0.12, 0.16, 0.41, 0.77, 1.15, 1.69, 1.94, 2.07, 2.07, 2.05, 1.54, 1.10, 0.86])
BOT = pchip([0, 0.06, 0.19, 0.65, 1.58, 2.6, 3.6, 5.0, 6.6, 24.6, 25.59, 29.11, 31.58, 34.39, 36.5, 37.57],
            [-0.38, -0.62, -0.80, -1.09, -1.30, -1.56, -1.78, -1.98, -2.07, -2.07, -2.01, -1.63, -1.04, -0.38, 0.15, 0.44])
HW = pchip([0, 0.06, 0.19, 0.65, 1.4, 2.05, 3.44, 4.84, 6.47, 25.6, 29.0, 31.5, 34.4, 36.5, 37.57],
           [0.0, 0.32, 0.56, 0.95, 1.35, 1.58, 1.83, 1.94, 1.975, 1.975, 1.78, 1.45, 0.95, 0.50, 0.22])

def dims(x):
    """(half width, half height, centre z) of the cross-section at station x (nose at +18.785)"""
    d = min(max(L_NOSE - x, 0.0), LEN)
    zt, zb, hw = TOP(d), BOT(d), HW(d)
    return max(hw, 1e-4), max((zt - zb) / 2, 1e-4), (zt + zb) / 2

def fus(x):
    ry, rz, zc = dims(x)
    return rz / RZ, zc

def surf(x, z, side, off=0.0):
    ry, rz, zc = dims(x)
    u = max(-0.999, min(0.999, (z - zc) / rz))
    y = side * ry * math.sqrt(1 - u * u)
    ny, nz = y / ry ** 2, (z - zc) / rz ** 2
    l = math.hypot(ny, nz) or 1
    return Vector((x, y + off * ny / l, z + off * nz / l))

def surf_a(x, th, off=0.0):
    ry, rz, zc = dims(x); a = math.radians(th)
    y = math.sin(a) * ry; z = zc + math.cos(a) * rz
    ny, nz = y / ry ** 2, (z - zc) / rz ** 2; l = math.hypot(ny, nz) or 1
    return Vector((x, y + off * ny / l, z + off * nz / l))

def inside_fus(p, margin=0.0):
    ry, rz, zc = dims(p.x)
    ry, rz = ry - margin, rz - margin
    if ry <= 0 or rz <= 0: return False
    return (p.y / ry) ** 2 + ((p.z - zc) / rz) ** 2 <= 1.0

def clamp_fus(p, margin=0.04):
    """pull a point back inside the fuselage hull (radially), keeping x"""
    ry, rz, zc = dims(p.x)
    ry, rz = max(ry - margin, 0.01), max(rz - margin, 0.01)
    k = (p.y / ry) ** 2 + ((p.z - zc) / rz) ** 2
    if k <= 1.0: return p
    s = 1 / math.sqrt(k)
    return Vector((p.x, p.y * s, zc + (p.z - zc) * s))
