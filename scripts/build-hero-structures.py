#!/usr/bin/env python3
"""Build assets/hero-plate/structures.json — what the hero figure says about each PDB.

The hero plate (assets/hero-plate/hero-plate.js) draws today's Drug of the Day complex
and captions it. Every word of that caption must come from the PDB entry itself, not from
memory, so this script asks RCSB's data API and writes the answers down:

    method       exptl.method                       e.g. X-RAY DIFFRACTION, ELECTRON MICROSCOPY
    resolution   rcsb_entry_info.resolution_combined[0], in angstrom
    title        struct.title
    ligand       the chemical component the figure treats as THE ligand (stick + pocket centre)
    bound        true  when that component IS the drug (name or synonym match, or a reviewed
                       override below);
                 false when the entry is a surrogate: the receptor is right, the ligand is not
                       the drug. The caption then says so.

Which drug maps to which PDB is NOT decided here. assets/dotd.js is the one picker
(scripts/check-dotd.mjs enforces that); this script reads its ROWS and nothing else.

Run from the repo root (needs network access to data.rcsb.org only):
    python3 scripts/build-hero-structures.py            # rewrite the manifest
    python3 scripts/build-hero-structures.py --check    # exit 1 if the manifest is stale
"""
import json
import re
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DOTD = ROOT / "assets" / "dotd.js"
OUT = ROOT / "assets" / "hero-plate" / "structures.json"
API = "https://data.rcsb.org/graphql"

# The plate's default when no drug row is available (no JS clock, dotd.js missing):
# streptavidin–biotin, the reference complex the preview figure was drawn from.
FALLBACK = {"pdb": "1STP", "drug": "Biotin", "comp": "BTN"}

# Crystallisation and solubilisation additives, ions, glycans, lipids and detergents.
# Never "the ligand", whatever their weight.
ADDITIVES = set("""
HOH DOD NA CL K MG CA ZN MN FE CU CO NI CD HG SR BA CS RB LI IOD BR F SO4 PO4 NO3 ACT FMT
GOL EDO PEG PG4 PGE 1PE P6G 2PE 12P 15P PE4 PE5 PE8 MPD TRS CIT EPE MES HEPES BU3 DMS
NAG NDG BMA MAN FUC GAL GLC BGC SUC TRE
CLR Y01 CHS OLC OLA OLB OLM MYR PLM STE PAM LPP POV POP PCW PEE PEF PGW CDL 3PE 6PL
LMT LMN DMU BOG OCT HEX DEC UND DD9 D10 D12 R16 TWT MYS LDA 6OU UNL UNX 2CV A85 AV0
J40 PTY P5S DAO HTG SOG BNG CPS 7Q9 8K6
""".split())

# Reviewed by hand against each entry's own component list (2026-12-12). The automatic
# rule (exact name or synonym match, else the heaviest non-additive component) gets these
# wrong, so each one is stated. (comp, bound): bound=True only where the component IS the
# drug; comp=None where the entry holds no ligand worth drawing.
SLUG_OVERRIDES = {
    "ibogaine":    ("HJM", True),    # (5beta)-12-methoxyibogamine = ibogaine
    "donepezil":   ("E20", True),    # 1-benzyl-4-[(5,6-dimethoxy-1-indanon-2-yl)methyl]piperidine
    "risperidone": ("8NU", True),    # 6CM4 is the risperidone-bound D2 structure
    "clonazepam":  ("DZP", False),   # 6HUP holds diazepam; PIO is a lipid
    "ghb":         ("2C0", False),   # baclofen at the GABA-B orthosteric site; FN0 is the PAM
    "valproate":   ("IYJ", False),   # Nav1.7 with lamotrigine; LPE is a lipid
    "thc":         ("8D3", False),   # AM11542; FMN belongs to the flavodoxin fusion
    "gabapentin":  (None, False),    # 7VFS: no gabapentinoid in the entry
    "pregabalin":  (None, False),
}


def gql(query, variables):
    body = json.dumps({"query": query, "variables": variables}).encode()
    req = urllib.request.Request(API, data=body, headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=60) as r:
        out = json.load(r)
    if out.get("errors"):
        raise SystemExit("RCSB GraphQL error: %s" % out["errors"])
    return out["data"]


QUERY = """
query($ids: [String!]!) {
  entries(entry_ids: $ids) {
    rcsb_id
    struct { title }
    exptl { method }
    rcsb_entry_info { resolution_combined }
    nonpolymer_entities {
      rcsb_nonpolymer_entity_container_identifiers { auth_asym_ids }
      nonpolymer_comp {
        chem_comp { id name formula_weight }
        rcsb_chem_comp_synonyms { name }
      }
    }
  }
}
"""


def dotd_rows():
    rows = []
    for line in DOTD.read_text(encoding="utf-8").splitlines():
        m = re.match(r'^\s*"([^"]+)",?\s*$', line)
        if not m or m.group(1).count("|") != 7:
            continue
        name, slug, series, pdb = m.group(1).split("|")[:4]
        rows.append({"drug": name, "slug": slug, "series": series, "pdb": pdb.upper()})
    if len(rows) < 10:
        raise SystemExit("could not read the ROWS of assets/dotd.js")
    return rows


def norm(s):
    s = s.lower()
    s = re.sub(r"\b(hcl|hydrochloride|sulfate|tartrate|citrate|maleate|mesylate|free base)\b", "", s)
    s = re.sub(r"[^a-z0-9]+", "", s)
    return s


def drug_keys(drug):
    # "Cocaine HCl" -> cocaine; "Salvinorin A" -> salvinorina; "THC (Δ9)" -> thc
    base = re.sub(r"\(.*?\)", "", drug)
    keys = {norm(base)}
    for part in re.split(r"[/·,]", base):
        if norm(part):
            keys.add(norm(part))
    return {k for k in keys if len(k) >= 3}


def pick(entry, drug, override):
    # override: None (automatic), or (comp, bound) from SLUG_OVERRIDES
    ligs = []
    for e in entry.get("nonpolymer_entities") or []:
        comp = (e.get("nonpolymer_comp") or {})
        cc = comp.get("chem_comp") or {}
        cid = cc.get("id")
        if not cid:
            continue
        names = [cc.get("name") or ""] + [s["name"] for s in (comp.get("rcsb_chem_comp_synonyms") or [])]
        ligs.append({
            "comp": cid,
            "name": (cc.get("name") or cid),
            "weight": cc.get("formula_weight") or 0,
            "names": names,
            "chains": (e.get("rcsb_nonpolymer_entity_container_identifiers") or {}).get("auth_asym_ids") or [],
        })
    if override:
        comp, bound = override
        if comp is None:
            return None, False
        hit = [l for l in ligs if l["comp"] == comp]
        if not hit:
            raise SystemExit("%s: override %s is not a component of the entry" % (entry["rcsb_id"], comp))
        return hit[0], bound
    keys = drug_keys(drug)
    for l in ligs:
        if any(k == norm(n) for n in l["names"] for k in keys):
            return l, True
    real = [l for l in ligs if l["comp"] not in ADDITIVES and l["weight"] >= 100]
    real.sort(key=lambda l: -l["weight"])
    return (real[0] if real else None), False


def build():
    rows = dotd_rows()
    ids = sorted({r["pdb"] for r in rows} | {FALLBACK["pdb"]})
    entries = {}
    for i in range(0, len(ids), 25):
        for e in gql(QUERY, {"ids": ids[i:i + 25]})["entries"] or []:
            entries[e["rcsb_id"].upper()] = e
    missing = [i for i in ids if i not in entries]
    if missing:
        raise SystemExit("RCSB returned nothing for: %s" % ", ".join(missing))

    structures = {}
    for pid in ids:
        e = entries[pid]
        res = (e.get("rcsb_entry_info") or {}).get("resolution_combined") or []
        structures[pid] = {
            "method": ((e.get("exptl") or [{}])[0].get("method") or "").upper(),
            "resolution": round(res[0], 2) if res else None,
            "title": ((e.get("struct") or {}).get("title") or "").strip(),
        }

    drugs = {}
    for r in rows + [dict(FALLBACK, slug="", series="")]:
        e = entries[r["pdb"]]
        ov = SLUG_OVERRIDES.get(r["slug"]) if r["slug"] else (r["comp"], True)
        lig, bound = pick(e, r["drug"], ov)
        drugs[r["slug"] or "_fallback"] = {
            "drug": r["drug"],
            "series": r["series"],
            "pdb": r["pdb"],
            "ligand": lig["comp"] if lig else None,
            "ligandName": lig["name"] if lig else None,
            "ligandChain": (lig["chains"] or [None])[0] if lig else None,
            "bound": bool(lig) and bound,
        }

    return {
        "source": "RCSB PDB data API (data.rcsb.org/graphql), built by scripts/build-hero-structures.py",
        "fallback": "_fallback",
        "structures": structures,
        "drugs": drugs,
    }


def main():
    data = build()
    text = json.dumps(data, indent=1, ensure_ascii=False, sort_keys=True) + "\n"
    if "--check" in sys.argv:
        if not OUT.exists() or OUT.read_text(encoding="utf-8") != text:
            print("assets/hero-plate/structures.json is stale: run scripts/build-hero-structures.py")
            sys.exit(1)
        print("structures.json is current")
        return
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(text, encoding="utf-8")
    d = data["drugs"]
    print("%d drugs · %d bound · %d surrogate · %d no ligand" % (
        len(d), sum(v["bound"] for v in d.values()),
        sum(1 for v in d.values() if v["ligand"] and not v["bound"]),
        sum(1 for v in d.values() if not v["ligand"])))


if __name__ == "__main__":
    main()
