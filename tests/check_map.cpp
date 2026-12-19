// Host only. Exercise the pinned renderer's real slot manager with its
// own fake display service. No head-unit code or vehicle I/O in this test.
#define main upstream_slots_test_main
#include "test/slots_test.cpp"
#undef main
#include <cassert>

static void report(Rig &r) {
    const auto &st = r.m.status(0);
    const auto &spec = r.m.targets()[0];
    std::printf("target map: slot 0x%llx scene 0x%llx %ux%u: %s",
                (unsigned long long)spec.slot, (unsigned long long)spec.scene_id,
                spec.width, spec.height, target_state_name(st.state));
    if (st.holder != Holder::None) std::printf(" (%s)", holder_name(st.holder));
    if (!st.reason.empty()) std::printf(" %s", st.reason.c_str());
    const std::string rendering = r.m.rendering_text(0, r.now);
    if (!rendering.empty()) std::printf("; %s", rendering.c_str());
    std::printf("\n%send-report\n", r.m.table_text().c_str());
}

int main() {
    Rig r({0x111});
    r.rows(kMapSlot, 2, {{kHmiMap, 1}});
    assert(r.state(0) == TargetState::Idle);
    report(r);
    r.m.want(0, true, true, false, true, false);
    r.m.tick(r.now);
    assert(r.state(0) == TargetState::Acquiring);
    r.rows(kMapSlot, 2, {{kHmiMap, 1}, {kMapScene, 3}});
    r.m.on_parked(kMapScene, r.now);
    assert(r.state(0) == TargetState::Parked);
    assert(r.m.status(0).holder == Holder::Stock);
    assert(r.m.status(0).reason == "parked behind stock");
    r.run(20);
    assert(joined().find("take over map 0x1000300") != std::string::npos);
    r.rows(kMapSlot, 2, {{kHmiMap, 3}, {kMapScene, 1}});
    r.m.on_subscription(kMapScene, true, false, "bench", r.now);
    r.m.on_shown(kMapScene, r.now);
    r.run(900);
    assert(r.state(0) == TargetState::Shown);
    report(r);
    r.m.want(0, false, false, false, true, false);
    r.run(2300); // the upstream test Rig has a two-second linger
    assert(joined().find("release map") != std::string::npos);
    assert(r.state(0) == TargetState::Idle);
    r.rows(kMapSlot, 2, {{kHmiMap, 1}, {kMapScene, 0}});
    report(r);
    return 0;
}
