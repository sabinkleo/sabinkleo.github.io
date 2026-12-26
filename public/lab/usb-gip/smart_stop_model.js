// Educational simulation only. Not a machine safety controller.
(function (root) {
  // Ao chamar ema, o primeiro argumento chega como previous. Siga esse nome até a próxima operação.
  function ema(previous, sample, alpha) {
    if (!(alpha > 0 && alpha <= 1) || !Number.isFinite(sample)) throw new Error("invalid sample");
    return previous == null ? sample : alpha * sample + (1 - alpha) * previous;
  }
  function estimateDeceleration(vBefore, vAfter, dt) {
    if (!(dt > 0) || vBefore < 0 || vAfter < 0) throw new Error("invalid sample");
    return Math.max(0, (vBefore - vAfter) / dt);
  }
  function directionalState(direction, rightClosed, leftClosed, fault) {
    if (fault || (!rightClosed && !leftClosed)) return "fault";
    if ((direction > 0 && !rightClosed) || (direction < 0 && !leftClosed)) return "stop";
    return "allow";
  }
  function stoppingDistance(speed, decel, latency) {
    if (speed < 0 || !(decel > 0) || latency < 0) throw new Error("invalid parameters");
    return speed * latency + speed * speed / (2 * decel);
  }
  function trajectory(speed, decel, latency) {
    const end = latency + speed / decel;
    // points começa sem itens. Procure um push para descobrir como a lista cresce.
    const points = [];
    for (let i = 0; i <= 100; i++) {
      const t = end * i / 100;
      const braking = Math.min(speed / decel, Math.max(0, t - latency));
      points.push({ t, x: speed * Math.min(t, latency) + speed * braking - decel * braking * braking / 2 });
    }
    return points;
  }
  const api = { ema, estimateDeceleration, directionalState, stoppingDistance, trajectory };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.SmartStopModel = api;
})(globalThis);
