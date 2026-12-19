import * as T from "three";

function cloneModel(source, name, scale) {
  if (!source) return null;
  const root = source.clone(true);
  root.name = name;
  root.visible = false;
  root.scale.setScalar(scale);
  root.traverse((node) => {
    if (!node.isMesh) return;
    node.geometry = node.geometry.clone();
    node.material = Array.isArray(node.material)
      ? node.material.map((material) => material.clone())
      : node.material.clone();
    node.castShadow = false;
    node.receiveShadow = false;
  });
  return root;
}

function animator(root, clips, name) {
  const matching = clips?.filter((item) => item.name.includes(name));
  if (!matching?.length) return null;
  const mixer = new T.AnimationMixer(root),
    actions = matching.map((clip) => mixer.clipAction(clip));
  return { mixer, actions, running: false };
}

function setMotion(animation, active, dt) {
  if (!animation) return;
  if (active && !animation.running) {
    animation.actions.forEach((action) => action.reset().play());
    animation.running = true;
  } else if (!active && animation.running) {
    animation.actions.forEach((action) => action.stop());
    animation.running = false;
  }
  if (active) animation.mixer.update(dt);
}

function birdActor(scene, source, clips) {
  const root = cloneModel(source, "Free-drive bird", 1.8);
  if (!root) return null;
  const wings = [
    root.getObjectByName("Wing_L"),
    root.getObjectByName("Wing_R"),
  ];
  scene.add(root);
  return { root, wings, animation: animator(root, clips, "Bird_Flap") };
}

function monkeyActor(scene, source, clips) {
  const root = cloneModel(source, "Free-drive macaque", 1.24);
  if (!root) return null;
  const parts = {
    leftArm: root.getObjectByName("Arm_L"),
    rightArm: root.getObjectByName("Arm_R"),
    leftLeg: root.getObjectByName("Leg_L"),
    rightLeg: root.getObjectByName("Leg_R"),
    tail: root.getObjectByName("Tail"),
  };
  scene.add(root);
  return {
    root,
    parts,
    animation: animator(root, clips, "Macaque_Leap"),
    stop: null,
    jumping: false,
  };
}

export function createValleyWildlife(
  scene,
  birdModel,
  monkeyModel,
  stops,
  quality,
) {
  const birdCount = quality < 2 ? 1 : 2,
    monkeyCount = quality < 2 ? 1 : 2,
    birds = birdModel
      ? Array.from({ length: birdCount }, () =>
          birdActor(scene, birdModel, birdModel.userData.animations),
        ).filter(Boolean)
      : [],
    monkeys = monkeyModel
      ? Array.from({ length: monkeyCount }, () =>
          monkeyActor(scene, monkeyModel, monkeyModel.userData.animations),
        ).filter(Boolean)
      : [],
    right = new T.Vector3(),
    forward = new T.Vector3(),
    center = new T.Vector3();
  let clock = 0,
    nextBird = 0.85,
    seed = 981;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };

  function launchBird(actor, race) {
    forward.set(Math.sin(race.heading), 0, Math.cos(race.heading));
    right.set(-Math.cos(race.heading), 0, Math.sin(race.heading));
    const pair = stops.find(({ a, b }) => {
      center.lerpVectors(a, b, 0.5);
      center.x -= race.X;
      center.z -= race.Z;
      const d = center.dot(forward);
      return d > 18 && d < 115 && Math.abs(center.dot(right)) < 17;
    });
    if (!pair) return false;
    const aRight = pair.a.dot(right) > pair.b.dot(right);
    actor.start = aRight ? pair.a : pair.b;
    actor.end = aRight ? pair.b : pair.a;
    actor.elapsed = 0;
    actor.duration = 1.6;
    actor.root.position.copy(actor.start);
    actor.root.rotation.y = Math.atan2(
      actor.end.x - actor.start.x,
      actor.end.z - actor.start.z,
    );
    actor.root.visible = true;
    setMotion(actor.animation, true, 0);
    return true;
  }

  function poseMonkey(actor, stop, u, jumping) {
    const { leftArm, rightArm, leftLeg, rightLeg, tail } = actor.parts;
    if (actor.animation) return;
    const reach = jumping ? Math.sin(Math.PI * u) : 0;
    if (leftArm) leftArm.rotation.y = -0.22 - reach * 0.5;
    if (rightArm) rightArm.rotation.y = 0.22 + reach * 0.5;
    if (leftLeg) leftLeg.rotation.y = reach * 0.48;
    if (rightLeg) rightLeg.rotation.y = -reach * 0.48;
    if (tail) tail.rotation.x = Math.sin(clock * 2 + stop.id) * 0.12;
  }

  return (camera, dt, race) => {
    const step = Math.min(0.1, Math.max(0, Number(dt) || 0));
    clock += step;
    nextBird -= step;
    if (nextBird <= 0 && birds.length) {
      const actor = birds.find((bird) => !bird.root.visible);
      nextBird = actor && launchBird(actor, race) ? 4 + random() * 3 : 0.18;
    }
    for (const actor of birds) {
      if (!actor.root.visible) continue;
      actor.elapsed += step;
      if (actor.elapsed >= actor.duration) {
        actor.root.visible = false;
        setMotion(actor.animation, false, 0);
        continue;
      }
      const u = actor.elapsed / actor.duration;
      actor.root.position.copy(actor.start).lerp(actor.end, u);
      actor.root.position.y += Math.sin(Math.PI * u) * 2.1;
      if (actor.animation) actor.animation.mixer.update(step);
      else {
        const flap = Math.sin(clock * 13.8) * 0.58;
        if (actor.wings[0]) actor.wings[0].rotation.z = flap;
        if (actor.wings[1]) actor.wings[1].rotation.z = -flap;
      }
    }

    const nearby = (stops || [])
      .map((stop) => [
        stop,
        stop.a.distanceToSquared(camera.position) +
          stop.b.distanceToSquared(camera.position),
      ])
      .filter(([, distance]) => distance < 190 * 190)
      .sort((a, b) => a[1] - b[1])
      .slice(0, monkeys.length);
    for (let i = 0; i < monkeys.length; i++) {
      const actor = monkeys[i],
        stop = nearby[i]?.[0];
      actor.root.visible = !!stop;
      if (!stop) {
        setMotion(actor.animation, false, 0);
        actor.stop = null;
        continue;
      }
      actor.stop = stop;
      const flight = 1.65,
        pause = 2.2 + (stop.id % 4) * 0.27,
        cycle = 2 * (flight + pause),
        phase = (clock + stop.id * 1.7) % cycle,
        reverse = phase >= flight + pause,
        inFlight = phase < flight || (reverse && phase < 2 * flight + pause),
        elapsed = reverse ? phase - flight - pause : phase,
        u = Math.min(1, elapsed / flight),
        start = reverse ? stop.b : stop.a,
        end = reverse ? stop.a : stop.b;
      actor.root.position.copy(start).lerp(end, u);
      actor.root.position.y += Math.sin(Math.PI * u) * 2.3;
      actor.root.rotation.y = Math.atan2(end.x - start.x, end.z - start.z);
      if (actor.animation) setMotion(actor.animation, inFlight, step);
      else poseMonkey(actor, stop, u, inFlight);
    }
  };
}
