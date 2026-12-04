
import bpy, math
from mathutils import Quaternion
def pose(c):
    """same sign rules as src/common/airplane3d.tsx"""
    rig = bpy.data.collections["Rigs"]
    for e in rig.objects:
        if not e.name.startswith("Hinge_"): continue
        if "q0" not in e: e["q0"] = list(e.matrix_basis.to_quaternion())
        q0 = Quaternion(e["q0"])
        k = e.get("kind"); right = e.name.endswith("_R"); lr = 1 if right else -1
        d = math.radians; a = 0.0
        if k == "flap": a = -d(e["full_deg"]) * c.get("flaps", 0)
        elif k == "slat": a = -d(e["deploy_deg"]) * c.get("slats", 0)
        elif k == "spoiler": a = -lr * d(e["max_deg"]) * c.get("spoilers", 0)
        elif k == "aileron": a = -d(20) * c.get("aileron", 0)
        elif k == "elevator": v = c.get("elevator", 0); a = -lr * d(30 if v > 0 else 17) * v
        elif k == "rudder": a = d(25) * c.get("rudder", 0)
        elif k == "ths": v = c.get("ths", 0); a = -d(13.5 if v > 0 else 4) * v
        elif k == "main_gear": a = d(e["retract_deg"]) * c.get("gear", 0)
        elif k == "nose_gear": a = -d(e["retract_deg"]) * c.get("gear", 0)
        elif k == "gear_door": a = d(e["open_deg"]) * c.get("gearDoors", 0)
        elif k == "door": a = lr * d(e["open_deg"]) * c.get("doors", 0)
        elif k == "thrust_reverser_door": a = d(e["deploy_deg"]) * c.get("reversers", 0)
        elif k == "fan_cowl": a = (1 if "FanCowlR" in e.name else -1) * d(e["open_deg"]) * c.get("fanCowls", 0)
        e.rotation_mode = 'QUATERNION'
        loc, sca = e.matrix_basis.to_translation(), e.matrix_basis.to_scale()
        e.rotation_quaternion = q0 @ Quaternion((1, 0, 0), a)
