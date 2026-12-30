import { createServer } from "vite";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const server = await createServer({
  server: { host: "127.0.0.1", port: 4218, strictPort: true },
  plugins: [
    {
      name: "inspect-room",
      enforce: "pre",
      transform(code, id) {
        if (id.endsWith("/Scene.tsx"))
          return code
            .replace(
              "if (active) r.tick",
              "window.inspectRoom={r,character,body,camera,orbit,plan,phone,book,desk,renderer,groups}; if(active && (!window.freeze || r.reaction))r.tick",
            )
            .replace(
              "interact(performance.now())",
              "interact(performance.now()+(window.offsetMs||0))",
            );
      },
    },
  ],
});
await server.listen();
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    hasTouch: true,
    viewport: { width: 1100, height: 940 },
  });
  const errors = [];
  page.on("pageerror", (e) => {
    errors.push(e);
    console.error(e);
  });
  page.on("console", (m) => {
    if (m.type() === "error" || m.text().includes("PropertyBinding")) {
      console.log(m.text());
      errors.push(m.text());
    }
  });
  page.setDefaultTimeout(12000);
  await page.goto("http://127.0.0.1:4218");
  const click = (text) => page.getByText(text, { exact: true }).first().click();
  await click("Мужской");
  await click("Телосложение");
  await page.locator(".variants button").nth(1).click();
  await click("Гардероб");
  await page
    .getByRole("group", { name: "Категории гардероба" })
    .getByRole("button", { name: "Худи", exact: true })
    .click();
  await page.locator(".pieces").getByRole("button", { name: "Худи", exact: true }).click();
  await click("Материал");
  await click("Сатин");
  await click("Выбрать комнату");
  await page.waitForFunction(() => window.inspectRoom);
  await page.locator('canvas[data-motion="wave-perform"]').waitFor();
  assert.equal(
    await page.evaluate(
      () =>
        window.inspectRoom.body.getObjectByName("wardrobe_mist")?.material
          .roughness,
    ),
    0.52,
  );
  async function tapActor(touch = false) {
    const position = await page
      .locator("canvas[data-motion]")
      .evaluate((canvas) => {
        const { body, camera } = window.inspectRoom;
        const point = body
          .getObjectByName("Head")
          .getWorldPosition(body.position.clone());
        point.y += 0.135;
        point.project(camera);
        return {
          x: ((1 + point.x) * canvas.clientWidth) / 2,
          y: ((1 - point.y) * canvas.clientHeight) / 2,
        };
      });
    const target = page.locator("canvas[data-motion]");
    if (touch) await target.tap({ position });
    else await target.click({ position });
  }
  await page.locator('canvas[data-motion="wave-wait"]').waitFor();
  await tapActor(true);
  await page.locator('canvas[data-motion="react-wave"]').waitFor();
  await click("Войти в мир");
  await page.getByLabel("Новая задача", { exact: true }).waitFor();
  await page.locator("canvas[data-motion]").waitFor();
  assert.equal(await page.locator('canvas[data-motion^="wave"]').count(), 0);
  await page.locator('canvas[data-motion$="-walk"]').waitFor();
  await click("Задачи");
  await page.locator("canvas[data-motion]").waitFor({ state: "detached" });
  assert.equal(await page.locator("canvas[data-motion]").count(), 0);
  await click("Мир");
  await page.locator("canvas[data-motion]").waitFor();
  await page.addStyleTag({ content: ".scene{height:540px!important}" });
  const canvas = page.locator("canvas").first();
  console.log(
    await page.evaluate(() => {
      const { calls, triangles } = window.inspectRoom.renderer.info.render;
      return { calls, triangles };
    }),
  );
  await canvas.screenshot({ path: "node_modules/room-overview.png" });
  await page.setViewportSize({ width: 390, height: 844 });
  console.log(
    await page.evaluate(async () => {
      const { renderer } = window.inspectRoom;
      const start = performance.now(),
        initial = renderer.info.render.frame;
      await new Promise((resolve) => setTimeout(resolve, 3000));
      return {
        fps:
          ((renderer.info.render.frame - initial) * 1000) /
          (performance.now() - start),
        width: renderer.domElement.width,
        height: renderer.domElement.height,
      };
    }),
  );
  await page.setViewportSize({ width: 1100, height: 940 });
  await page.waitForTimeout(300);
  await page.evaluate(() => {
    window.freeze = true;
  });
  for (const [piece, action] of [
    ["bed", "sleep"],
    ["bed", "rest"],
    ["desk", "work"],
    ["sofa", "read"],
    ["rug", "phone"],
  ]) {
    const position = await canvas.evaluate(
      (el, [piece, action]) => {
        const { r, camera, groups } = window.inspectRoom;
        Object.assign(r, {
          activity: "idle",
          phase: "wait",
          requested: undefined,
        });
        const p = groups[piece].position.clone();
        p.y = { bed: 0.48, desk: 0.91, sofa: 0.48, rug: 0 }[piece];
        if (piece === "rug") p.x += 0.92;
        if (action === "rest") p.x += 0.85 * window.inspectRoom.plan.sign;
        p.project(camera);
        return {
          x: ((1 + p.x) * el.clientWidth) / 2,
          y: ((1 - p.y) * el.clientHeight) / 2,
        };
      },
      [piece, action],
    );
    await canvas.tap({ position });
    assert.equal(
      await page.evaluate(() => window.inspectRoom.r.requested),
      action,
      piece,
    );
  }
  await page.evaluate(() => {
    window.inspectRoom.r.requested = undefined;
  });
  for (const id of [
    "wave",
    "read",
    "work",
    "phone",
    "sleep",
    "rest",
    "walk",
    "idle",
    "phone-desk",
    "phone-bed",
  ]) {
    await page.evaluate((id) => {
      window.freeze = true;
      const { r, camera, orbit, plan } = window.inspectRoom;
      r.phonePlace = id.split("-")[1] ?? "sofa";
      Object.assign(r, {
        activity: id.startsWith("phone")
          ? "phone"
          : id === "walk"
            ? "idle"
            : id,
        phase: id === "walk" ? "walk" : "perform",
        elapsed: id === "walk" ? 0.46 : id.startsWith("phone") ? 0.68 : 2.6,
        duration: id === "walk" ? 1.84 : 18,
        steps: 4,
        distance: 1.38,
      });
      r.at = { ...(plan[r.place] ?? { x: 0, z: 0.62, yaw: 0.33 }) };
      orbit.target.set(
        r.at.x,
        r.place === "bed" ? 0.61 : 1,
        r.place === "bed" ? plan.bed.z - 1.07 : r.at.z,
      );
      camera.position.copy(orbit.target).add({ x: 6, y: 4, z: 9 });
      camera.zoom = id === "wave" ? 1 : 2.28;
      camera.updateProjectionMatrix();
      orbit.update();
    }, id);
    await page.waitForTimeout(300);
    const contacts = await page.evaluate(() => {
      const { body, phone, desk, book } = window.inspectRoom;
      const v = body.position.clone();
      const depths = [[], [], [], []];
      body.traverse((o) => {
        if (!o.isSkinnedMesh || !o.visible) return;
        for (let i = 0; i < o.geometry.attributes.position.count; i++) {
          o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld);
          const k = o.userData.slot;
          if (k === "arms" && o.geometry.attributes.position.getY(i) < 0.79) {
            const q = book.worldToLocal(v.clone());
            if (Math.abs(q.x) < 0.245 && Math.abs(q.z) < 0.16)
              depths[0].push(q.y);
            if (v.z < window.inspectRoom.plan.desk.z - 0.995)
              depths[1].push(v.y - desk.position.y - 0.99);
            phone.worldToLocal(v);
            if (Math.abs(v.x) < 0.076 && Math.abs(v.y) < 0.138)
              depths[o.geometry.attributes.position.getX(i) < 0 ? 2 : 3].push(
                v.z,
              );
          }
        }
      });
      return depths.map((arr) =>
        arr.length
          ? [Math.min(...arr), Math.max(...arr)].map((x) => +x.toFixed(3))
          : null,
      );
    });
    if (id.startsWith("phone")) {
      console.log(id, contacts.slice(2));
      assert.ok(Math.abs(contacts[2][0] - 0.016) < 0.008);
      assert.ok(Math.abs(contacts[3][1] + 0.022) < 0.006);
    }
    if (id === "rest" || id === "sleep") {
      const visible = await page.evaluate(() => {
        const { body } = window.inspectRoom;
        let letters = 0;
        body.parent.traverseVisible((o) => {
          if (o.isSprite) letters++;
        });
        return letters;
      });
      assert.equal(visible, id === "sleep" ? 3 : 0);
    }
    if (id === "read") assert.ok(Math.abs(contacts[0][1] + 0.049) < 0.025);
    if (id === "work") assert.ok(Math.abs(contacts[1][0]) < 0.025);
    await canvas.screenshot({ path: "node_modules/room-" + id + ".png" });
    if (id === "phone") {
      await page.evaluate(() => {
        const { camera, orbit, phone } = window.inspectRoom;
        phone.getWorldPosition(orbit.target);
        camera.position.copy(orbit.target).add({ x: 10, y: 2, z: 3 });
        orbit.maxZoom = 6;
        camera.zoom = 5.8;
        camera.updateProjectionMatrix();
        orbit.update();
      });
      await page.waitForTimeout(250);
      await canvas.screenshot({ path: "node_modules/room-grip.png" });
      await page.evaluate(() => {
        const { camera, orbit, body } = window.inspectRoom;
        body.getWorldPosition(orbit.target);
        orbit.target.y += 0.35;
        camera.position.copy(orbit.target).add({ x: 6, y: 4, z: 9 });
        camera.zoom = 2.28;
        camera.updateProjectionMatrix();
        orbit.update();
      });
      await page.waitForTimeout(250);
      await tapActor();
      assert.equal(
        await page.evaluate(() => window.inspectRoom.r.reaction),
        undefined,
      );
      await page.evaluate(() => (window.offsetMs = 61000));
    }
    if (["idle", "read", "phone"].includes(id)) {
      await tapActor(id === "phone");
      const reaction = id === "idle" ? "wave" : "look";
      await page.locator('[data-motion="react-' + reaction + '"]').waitFor();
      await page.waitForTimeout(650);
      assert.equal(
        await page.evaluate(() => window.inspectRoom.r.time),
        id === "phone" ? 0.68 : 2.6,
      );
      await canvas.screenshot({
        path: "node_modules/room-react-" + id + ".png",
      });
      await tapActor();
      await page.locator('[data-motion="' + id + '-perform"]').waitFor();
      assert.ok(await page.evaluate(() => window.inspectRoom.r.time < 2.71));
    }
  }
  const report = await page.evaluate(async () => {
    const { character, body, r, plan } = window.inspectRoom;
    const { Resident, layoutFor } = await import("/src/room/behavior.ts");
    const { pieces, slots } = await import("/src/wardrobe/catalog.ts");
    const groups = slots.map((slot) => pieces.filter((p) => p.slot === slot));
    const count = Math.max(...groups.map((g) => g.length));
    let frames = 0,
      worstFloor = 0,
      bedClearance = Infinity;
    const v = body.position.clone();
    const contacts = {};
    const gait = { frames: 0, drift: 0, groundError: 0, pivotError: 0 };
    function inspectRoute(layout) {
      const actor = new Resident(
        layout,
        { items: new Set(["free", "sofa", "desk", "bed", "computer"]) },
        false,
        () => 0.5,
        character.hipDelta,
      );
      let stance = -1;
      const anchor = v.clone();
      let stops = 0;
      while (stops < 3) {
        if (gait.frames > 40000) throw Error("Route did not complete");
        actor.tick(1 / 30);
        if (actor.phase === "perform") {
          actor.tick(actor.duration - actor.elapsed + 0.001);
          stops++;
        }
        const f = character.animate(actor, 1 / 30);
        body.position.set(f.x, f.y + 0.006, f.z);
        body.rotation.set(f.tilt, f.yaw, 0, "YXZ");
        body.children[0].position.y = -f.hip;
        body.updateMatrixWorld(true);
        gait.frames++;
        const foot = (side) =>
          body.getObjectByName("Foot" + side).getWorldPosition(v);
        if (actor.phase === "walk") {
          const index = Math.floor(actor.stride);
          foot(index % 2 ? "R" : "L");
          gait.groundError = Math.max(gait.groundError, Math.abs(v.y - 0.145));
          v.y = 0;
          if (stance !== index) anchor.copy(v);
          stance = index;
          gait.drift = Math.max(gait.drift, anchor.distanceTo(v));
        } else {
          stance = -1;
          if (actor.phase === "turn" || actor.phase === "face") {
            gait.pivotError = Math.max(
              gait.pivotError,
              Math.abs(Math.min(foot("R").y, foot("L").y) - 0.145),
            );
          }
        }
      }
    }
    for (const female of [true, false]) {
      for (let n = 0; n < count; n++) {
        const outfit = Object.fromEntries(
          groups.map((g) => {
            const { slot, id, color } = g[n % g.length];
            return [slot, { id, color }];
          }),
        );
        const preset = n % 10;
        await character.apply(female, {
          outfit,
          body: "body" + preset,
          hair: "hair" + (n % 10),
        });
        if ([0, 1, 7].includes(n))
          for (const layout of [0, 1, 2]) inspectRoute(layoutFor(layout));
        const meshes = [];
        body.traverse((o) => {
          if (o.isSkinnedMesh && o.visible) meshes.push(o);
        });
        if (meshes.filter((o) => o.userData.wardrobe).length !== 4)
          throw Error("Missing outfit");
        for (const activity of [
          "idle",
          "walk",
          "wave",
          "phone",
          "work",
          "read",
          "sleep",
          "rest",
          "draw",
          "stretch",
        ]) {
          r.phonePlace = ["sofa", "desk", "bed"][n % 3];
          r.activity = activity === "walk" ? "idle" : activity;
          r.at = { ...(plan[r.place] ?? { x: 0, z: 0.62, yaw: 0.33 }) };
          for (const progress of [0, 0.1, 0.25, 0.5, 0.65, 0.75, 0.9, 1]) {
            Object.assign(r, {
              phase: progress === 1 ? "perform" : "enter",
              duration: 1,
              elapsed:
                progress === 1 ? (activity === "phone" ? 0.69 : 4.6) : progress,
            });
            if (activity === "walk")
              Object.assign(r, {
                phase: "walk",
                steps: 5,
                distance: 4 * (0.5 + 0.49 * character.hipDelta),
                duration: 1,
                elapsed: progress,
              });
            const f = character.animate(r, 1 / 30);
            body.position.set(f.x, f.y + 0.006, f.z);
            body.rotation.set(f.tilt, f.yaw, 0, "YXZ");
            body.children[0].position.y = -f.hip;
            body.updateMatrixWorld(true);
            if (activity === "phone" && progress === 1) {
              const mesh = meshes.find((o) => o.userData.slot === "arms");
              const inv = body.children[0].matrixWorld.clone().invert();
              const q = f.phoneRotation.clone().invert();
              let rear = 1,
                screen = -1,
                tip = -1;
              for (
                let i = 0;
                i < mesh.geometry.attributes.position.count;
                i++
              ) {
                const pos = mesh.geometry.attributes.position;
                if (pos.getY(i) > 0.79) continue;
                mesh
                  .getVertexPosition(i, v)
                  .applyMatrix4(mesh.matrixWorld)
                  .applyMatrix4(inv)
                  .sub(f.phone)
                  .applyQuaternion(q);
                if (Math.abs(v.x) > 0.075 || Math.abs(v.y) > 0.138) continue;
                if (pos.getX(i) < 0) {
                  rear = Math.min(rear, v.z);
                  tip = Math.max(tip, v.x);
                } else screen = Math.max(screen, v.z);
              }
              contacts[preset] = [rear, screen, tip].map((x) =>
                Math.round(x * 1000),
              );
              if (
                Math.abs(rear - 0.016) > 0.008 ||
                Math.abs(screen + 0.022) > 0.006 ||
                tip < 0.02
              )
                throw Error("Grip lost " + [female, preset, rear, screen, tip]);
            }
            for (const o of meshes) {
              const shoes = o.userData.slot === "kicks";
              let min = Infinity;
              for (
                let i = 0;
                i < o.geometry.attributes.position.count;
                i += shoes ? 1 : 97
              ) {
                o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld);
                if (!Number.isFinite(v.lengthSq()) || v.length() > 6)
                  throw Error("Invalid skinning " + activity);
                min = Math.min(min, v.y);
              }
              if (shoes && r.place === "bed" && progress >= 0.9)
                bedClearance = Math.min(bedClearance, min - f.seat);
              if (shoes && activity === "walk" && Math.abs(min) > 0.018)
                throw Error("Foot contact lost " + min);
              if (shoes && progress === 1 && r.place !== "bed")
                worstFloor = Math.max(worstFloor, Math.abs(min));
            }
            frames++;
          }
        }
      }
    }
    return { frames, worstFloor, count, bedClearance, gait, contacts };
  });
  console.log(report);
  assert.ok(report.gait.drift < 0.003);
  assert.ok(report.gait.groundError < 0.006);
  assert.ok(report.gait.pivotError < 0.012);
  assert.ok(report.bedClearance >= 0);
  assert.ok(report.worstFloor < 0.017);
  // Earn through the production progression code in this isolated browser profile.
  const earn = (points) =>
    page.evaluate(async (points) => {
      const { modify } = await import("/src/storage.ts");
      const { add, complete } = await import("/src/domain.ts");
      const { task } = await import("/src/model.ts");
      await modify((s) => {
        points.forEach((value, index) => {
          const weights = [0, 0, 0, 0, 0];
          weights[index] = 100;
          for (let n = value; n > 0; n -= 1000) {
            const q = add(s, {
              ...task(),
              title: "Progress",
              scale: 5,
              difficulty: 4,
              target: 1000,
              weights,
            });
            complete(s, q.key, Math.min(n, 1000));
          }
        });
      });
    }, points);
  await earn([950, 100, 100]);
  await page.reload();
  await click("Обставить комнату");
  await click("Мебель");
  const cards = page.locator(".furnGrid");
  assert.equal(
    await cards.getByRole("button", { name: "Блокнот", exact: true }).count(),
    2,
  );
  await page.locator(".furnTabs").getByText("Награды").click();
  await cards.getByText("Гантели", { exact: true }).click();
  await click("В комнате");
  await cards.getByText("Гантели", { exact: true }).click();
  await click("90°");
  await click("К комнате");
  await cards
    .getByRole("button", { name: "Блокнот", exact: true })
    .first()
    .click();
  await click("Убрать");
  await click("Сохранить");
  await page.locator("canvas[data-motion]").waitFor();
  const saved = await page.evaluate(async () => {
    const { draft } = await import("/src/storage.ts");
    return draft("profile");
  });
  assert.equal(saved.roomKit.floor[0].turn, 1);
  assert.equal(saved.slots[0], "Гантели");
  assert.equal(saved.slots[1], undefined);
  assert.equal(saved.slots[2], "Блокнот");
  await earn([0, 0, 20000, 0, 20000]);
  await page.evaluate(async () => {
    const { draft, validate } = await import("/src/storage.ts");
    const state = await draft("profile");
    const data = structuredClone(state);
    const legacy = { "Два монитора": "Лаборатория", Радио: "Гостиная" };
    for (const entry of data.events)
      entry.items = entry.items.map((name) => legacy[name] ?? name);
    data.slots[2] = "Лаборатория";
    data.slots[4] = "Гостиная";
    const restored = validate(data);
    if (restored.slots[2] !== "Два монитора" || restored.slots[4] !== "Радио")
      throw Error("Legacy rewards lost");
  });
  await page.reload();
  await click("Обставить комнату");
  await click("Коллекция");
  await click("Два монитора");
  await click("Радио");
  await page
    .locator(".furnCard[aria-pressed=true]")
    .filter({ hasText: "Радио" })
    .waitFor();
  await page.waitForTimeout(380);
  await page.screenshot({ path: "node_modules/collection-room.png" });
  await click("Мебель");
  await click("Кровать");
  await click("90°");
  await click("90°");
  await click("Сохранить");
  await page.locator("canvas[data-motion]").waitFor();
  await page.reload();
  await page.waitForFunction(() => window.inspectRoom?.plan.bedSide === -1);
  const equipped = await page.evaluate(async () => {
    const { draft } = await import("/src/storage.ts");
    return (await draft("profile")).slots;
  });
  assert.equal(equipped[2], "Два монитора");
  assert.equal(equipped[4], "Радио");
  assert.ok(
    await page.evaluate(() => {
      const desk = window.inspectRoom.groups.desk;
      return desk.getObjectByName("Два монитора")?.children.length > 0;
    }),
  );
  await page.evaluate(() => {
    window.freeze = true;
    const { r, groups, plan } = window.inspectRoom;
    if (Math.cos(groups.bed.rotation.y) > -0.99)
      throw Error("Bed rotation lost");
    r.request("sleep");
    for (
      let i = 0;
      i < 800 && !(r.phase === "perform" && r.activity === "sleep");
      i++
    )
      r.tick(0.05);
    if (
      r.activity !== "sleep" ||
      r.phase !== "perform" ||
      r.at.z !== plan.bed.z
    )
      throw Error("Reverse entry failed");
  });
  await page.waitForTimeout(400);
  const alignment = await page.evaluate(() => {
    const { body, groups } = window.inspectRoom;
    const head = body
      .getObjectByName("Head")
      .getWorldPosition(body.position.clone());
    return groups.bed.worldToLocal(head).toArray();
  });
  assert.ok(
    alignment[0] < -0.5 && Math.abs(alignment[2]) < 0.25,
    JSON.stringify(alignment),
  );
  await page.screenshot({ path: "node_modules/reverse-bed.png" });
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await server.close();
}
