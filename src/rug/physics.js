const { Engine, Bodies, Body, Composite, Events } = Matter;
const origin = { x: 148, y: 315 },
  stepMs = 1000 / 120;
// Ao chamar world, o primeiro argumento chega como level. Siga esse nome até a próxima operação.
function world(level, impact) {
  const engine = Engine.create({ positionIterations: 9 });
  const add = (b) => (Composite.add(engine.world, b), b);
  const box = ([label, x, y, w, h]) =>
    Object.assign(
      add(
        Bodies.rectangle(x, y, w, h, {
          label,
          isStatic: label === 'floor' || label === 'shelf',
          friction: label === 'rug' ? 0.001 : 0.48,
          density: label === 'rug' ? 0.00042 : 0.001,
          restitution: 0.06,
        }),
      ),
      { w, h },
    );
  box(['floor', 400, 440, 1800, 60]);
  // Leia a transformação de um único item dentro de map. O conjunto dos resultados forma blocks.
  const blocks = levels[level].blocks.map(box),
    boss = blocks.find((b) => b.label === 'boss');
  const state = {
    blocks,
    boss,
    balls: [],
    hits: [],
    age: 0,
    used: false,
    won: false,
    trail: [],
  };
  function ball(x, y, r, vx, vy, kind) {
    const b = add(
      Bodies.circle(x, y, r, {
        label: 'coin',
        density: kind === 0 ? 0.011 : kind === 2 ? 0.013 : 0.006,
        restitution: 0.64,
        friction: 0.04,
        frictionAir: 0.001,
      }),
    );
    b.kind = kind;
    Body.setVelocity(b, { x: vx, y: vy });
    state.balls.push(b);
    return b;
  }
  state.fire = (dx, dy, kind) => {
    state.age = 0;
    state.used = false;
    state.trail = [];
    state.main = ball(origin.x, origin.y, 18, dx * 0.15, -dy * 0.15, kind);
  };
  state.trigger = () => {
    const b = state.main,
      k = b.kind;
    if (state.used || ![1, 2, 3].includes(k)) return;
    state.used = true;
    const { x, y } = b.position,
      v = b.velocity;
    if (k === 1) {
      for (const side of [-1, 1]) {
        const chip = ball(
          x + (side > 0 && y > 360 ? 34 : 0),
          Math.min(394, y + side * 34),
          14,
          v.x * (1 - side * 0.14),
          v.y + side * 5,
          1,
        );
        chip.partId = side;
      }
    } else if (k === 2) Body.setVelocity(b, { x: v.x * 1.85, y: v.y * 1.85 });
    else ball(x - 31, y, 11, -2, 1, 3);
  };
  Events.on(engine, 'collisionStart', ({ pairs }) => {
    for (let { bodyA: a, bodyB: b } of pairs) {
      if (b.label === 'coin') [a, b] = [b, a];
      const speed = Math.hypot(
        a.velocity.x - b.velocity.x,
        a.velocity.y - b.velocity.y,
      );
      if (a.label === 'coin')
        state.hits.push([
          state.age,
          b.label,
          b.position.x,
          blocks.indexOf(b),
          a.partId || 0,
        ]);
      if (a.kind === 4 && !a.stuck) {
        a.stuck = true;
        const offset = Matter.Vector.sub(a.position, b.position);
        Composite.add(
          engine.world,
          Matter.Constraint.create({
            bodyA: a,
            bodyB: b,
            pointB: offset,
            length: 0,
            stiffness: 1,
          }),
        );
      }
      if (speed > 2) impact(a.position, speed);
    }
  });
  state.tick = () => {
    Engine.update(engine, stepMs);
    state.age++;
    if (state.main.kind === 5 && state.age % 3 === 0)
      state.trail.push({ ...state.main.position });
    if (boss.position.y > levels[level].blocks.at(-1)[2] + 55) state.won = true;
  };
  return state;
}
