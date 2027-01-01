#!/usr/bin/env python3
"""Demonstração didática, exclusivamente sintética, do critério maximin."""
from math import isfinite
from random import Random

# ID: três cenários; None = não sobreviver.
CANDIDATES = {
    0: (1.05, 1.03, 1.01),
    1: (0.90, 1.40, 1.99),
    2: (1.10, None, 2.10),
    3: (1.18, 1.14, 1.05),
    4: (1.05, 1.20, 1.06),
    5: (1.20, 1.40, 1.10),
}

def brute_force(candidates):
    viable = [(min(rs), -i) for i, rs in candidates.items()
              if all(r is not None and isfinite(r) for r in rs)]
    return max(viable) if viable else None

def bounded_search(candidates):
    winner = None
    evaluations = 0
    ledger = []
    for i, ratios in sorted(candidates.items()):
        upper = float("inf")
        seen = []
        for ratio in ratios:
            evaluations += 1
            seen.append(ratio)
            if ratio is None or not isfinite(ratio):
                decision = "inviavel"
                break
            upper = min(upper, ratio)
            # Candidate tie priority cannot improve on smaller stable ID.
            if winner is not None and (upper, -i) <= winner:
                decision = "podado"
                break
        else:
            decision = "completo"
            winner = max(winner or (float("-inf"), 0), (upper, -i))
        ledger.append((i, decision, tuple(seen)))
    return winner, evaluations, ledger

def main():
    winner, evaluated, ledger = bounded_search(CANDIDATES)
    assert winner == brute_force(CANDIDATES)
    assert winner == (1.10, -5)
    assert evaluated == 13
    assert len(ledger) == len(CANDIDATES)
    for row in ledger:
        print(row)
    print(f"Campeao ID {-winner[1]}, escore {winner[0]:.2f}")
    print(f"Avaliacoes: {evaluated}/{sum(map(len, CANDIDATES.values()))}")
    print("PASS: resultado identico ao oraculo exaustivo")
    rng = Random(20261226)
    for _ in range(1000):
        count = rng.randrange(1, 7)
        synthetic = {
            i: tuple(None if rng.randrange(10) == 0 else rng.randrange(0, 21) / 10
                     for _ in range(count))
            for i in range(rng.randrange(1, 25))
        }
        result, _, _ = bounded_search(synthetic)
        assert result == brute_force(synthetic)
    print("PASS: 1.000 matrizes sinteticas reproduziveis")

if __name__ == "__main__":
    main()
