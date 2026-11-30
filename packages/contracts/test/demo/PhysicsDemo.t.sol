// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Test} from "forge-std/Test.sol";
import {SuvatDisplacement} from "../../src/demo/physics/SuvatDisplacement.sol";
import {SuvatSpeed} from "../../src/demo/physics/SuvatSpeed.sol";
import {NewtonGravitation} from "../../src/demo/physics/NewtonGravitation.sol";
import {OhmsLaw} from "../../src/demo/physics/OhmsLaw.sol";
import {HookesLaw} from "../../src/demo/physics/HookesLaw.sol";
import {IdealGas} from "../../src/demo/physics/IdealGas.sol";
import {ElasticCollision} from "../../src/demo/physics/ElasticCollision.sol";
import {KeplersThirdLaw} from "../../src/demo/physics/KeplersThirdLaw.sol";
import {MassEnergy} from "../../src/demo/physics/MassEnergy.sol";
import {ProjectileRange} from "../../src/demo/physics/ProjectileRange.sol";

contract PhysicsDemoTest is Test {
    uint256 internal constant WAD = 1e18;
    address constant DEPLOYER = address(0xB0B);

    SuvatDisplacement disp;
    SuvatSpeed speed;
    NewtonGravitation grav;
    OhmsLaw ohm;
    HookesLaw hooke;
    IdealGas gas;
    ElasticCollision collision;
    KeplersThirdLaw kepler;
    MassEnergy energy;
    ProjectileRange projectile;

    function setUp() public {
        vm.startPrank(DEPLOYER);
        disp = new SuvatDisplacement();
        speed = new SuvatSpeed();
        grav = new NewtonGravitation();
        ohm = new OhmsLaw();
        hooke = new HookesLaw();
        gas = new IdealGas();
        collision = new ElasticCollision();
        kepler = new KeplersThirdLaw();
        energy = new MassEnergy();
        projectile = new ProjectileRange();
        vm.stopPrank();
    }

    function test_physics_ownerIsDeployer() public view {
        assertEq(disp.owner(), DEPLOYER);
        assertEq(speed.owner(), DEPLOYER);
        assertEq(grav.owner(), DEPLOYER);
        assertEq(ohm.owner(), DEPLOYER);
        assertEq(hooke.owner(), DEPLOYER);
        assertEq(gas.owner(), DEPLOYER);
        assertEq(collision.owner(), DEPLOYER);
        assertEq(kepler.owner(), DEPLOYER);
        assertEq(energy.owner(), DEPLOYER);
        assertEq(projectile.owner(), DEPLOYER);
    }

    function test_displacement_known() public view {
        assertEq(disp.displacement(0, int256(2 * WAD), int256(3 * WAD)), int256(9 * WAD));
        assertEq(disp.displacement(int256(10 * WAD), -int256(2 * WAD), int256(4 * WAD)), int256(24 * WAD));
        assertEq(disp.displacement(int256(5 * WAD), 0, 0), 0);
    }

    function test_displacement_reverts() public {
        vm.expectRevert(SuvatDisplacement.NegativeTime.selector);
        disp.displacement(0, 0, -1);
    }

    function testFuzz_displacement_matches_school_formula(uint256 uU, uint256 aU, uint256 tU, bool negA) public view {
        int256 u = int256(bound(uU, 0, 40));
        int256 a = int256(bound(aU, 0, 15));
        if (negA) a = -a;
        int256 t = int256(bound(tU, 0, 30));
        int256 got = disp.displacement(u * int256(WAD), a * int256(WAD), t * int256(WAD));
        // Half-units survive in 1e18 fixed point, so the reference keeps the wad scale.
        int256 ref = u * t * int256(WAD) + a * t * t * int256(WAD) / 2;
        assertEq(got, ref);
    }

    function test_speed_known() public view {
        assertEq(speed.velocitySquared(0, int256(2 * WAD), int256(9 * WAD)), 36 * WAD);
        assertEq(speed.speed(0, int256(2 * WAD), int256(9 * WAD)), 6 * WAD);
        assertEq(speed.velocitySquared(int256(3 * WAD), -int256(WAD), int256(2 * WAD)), 5 * WAD);
    }

    function test_speed_reverts() public {
        vm.expectRevert(SuvatSpeed.Impossible.selector);
        speed.velocitySquared(0, -int256(WAD), int256(WAD));
    }

    function testFuzz_speed_matches_school_formula(uint256 uU, uint256 aU, uint256 sU, bool neg) public {
        int256 u = int256(bound(uU, 0, 40));
        int256 a = int256(bound(aU, 0, 10));
        int256 s = int256(bound(sU, 0, 20));
        if (neg) a = -a;
        int256 v2 = u * u + 2 * a * s;
        if (v2 < 0) {
            vm.expectRevert(SuvatSpeed.Impossible.selector);
            speed.velocitySquared(u * int256(WAD), a * int256(WAD), s * int256(WAD));
            return;
        }
        assertEq(speed.velocitySquared(u * int256(WAD), a * int256(WAD), s * int256(WAD)), uint256(v2) * WAD);
        uint256 v = speed.speed(u * int256(WAD), a * int256(WAD), s * int256(WAD));
        assertEq(v / WAD, _isqrt(uint256(v2)));
    }

    function test_gravity_known() public view {
        assertEq(grav.force(WAD, WAD, WAD), 66_743_000);
        assertEq(grav.force(0, WAD, WAD), 0);
    }

    function test_gravity_reverts() public {
        vm.expectRevert(NewtonGravitation.ZeroDistance.selector);
        grav.force(WAD, WAD, 0);
    }

    function testFuzz_gravity_matches_direct_division(uint256 m1, uint256 m2, uint256 r) public view {
        m1 = bound(m1, 0, 1e24);
        m2 = bound(m2, 0, 1e24);
        r = bound(r, 1, 1e20);
        uint256 num = 66_743_000 * m1 * m2;
        uint256 den = r * r;
        assertEq(grav.force(m1, m2, r), num / den);
    }

    function test_ohm_known() public view {
        assertEq(ohm.voltage(2 * WAD, 5 * WAD), 10 * WAD);
        assertEq(ohm.current(10 * WAD, 5 * WAD), 2 * WAD);
        assertEq(ohm.resistance(10 * WAD, 2 * WAD), 5 * WAD);
    }

    function test_ohm_reverts() public {
        vm.expectRevert(OhmsLaw.ZeroResistance.selector);
        ohm.current(WAD, 0);
        vm.expectRevert(OhmsLaw.ZeroCurrent.selector);
        ohm.resistance(WAD, 0);
    }

    function testFuzz_ohm_roundtrip(uint256 i, uint256 r) public view {
        i = bound(i, 1, 1e24);
        r = bound(r, 1, 1e24);
        uint256 v = i * r / WAD;
        assertEq(ohm.voltage(i, r), v);
        assertEq(ohm.current(v, r), v * WAD / r);
        if (i != 0) assertEq(ohm.resistance(v, i), v * WAD / i);
    }

    function test_hooke_known() public view {
        assertEq(hooke.force(100 * WAD, int256(WAD / 100)), -int256(WAD));
        assertEq(hooke.energy(100 * WAD, int256(WAD / 100)), WAD / 200);
        assertEq(hooke.energy(100 * WAD, -int256(WAD / 100)), WAD / 200);
        assertEq(hooke.force(0, int256(WAD)), 0);
    }

    function testFuzz_hooke_matches_formula(uint256 kU, int256 xU) public view {
        uint256 k = bound(kU, 0, 1000);
        int256 x = bound(xU, -100, 100);
        assertEq(hooke.force(k * WAD, x * int256(WAD)), -(x * int256(k)) * int256(WAD));
        uint256 xx = uint256(x < 0 ? -x : x);
        assertEq(hooke.energy(k * WAD, x * int256(WAD)), k * xx * xx * WAD / 2);
    }

    function test_gas_known() public view {
        uint256 r = 8_314_462_618_000_000_000;
        assertEq(gas.pressure(WAD, WAD, WAD), r);
        assertEq(gas.volume(WAD, WAD, WAD), r);
        assertEq(gas.temperature(WAD, WAD, WAD), WAD * WAD / r);
        assertEq(gas.amount(WAD, WAD, WAD), WAD * WAD / r);
        assertEq(gas.pressure(WAD, 0, WAD), 0);
    }

    function test_gas_reverts() public {
        vm.expectRevert(IdealGas.ZeroVolume.selector);
        gas.pressure(WAD, WAD, 0);
        vm.expectRevert(IdealGas.ZeroPressure.selector);
        gas.volume(WAD, WAD, 0);
        vm.expectRevert(IdealGas.ZeroAmount.selector);
        gas.temperature(WAD, WAD, 0);
        vm.expectRevert(IdealGas.ZeroTemperature.selector);
        gas.amount(WAD, WAD, 0);
    }

    function testFuzz_gas_matches_direct_product(uint256 n, uint256 t, uint256 v) public view {
        n = bound(n, 0, 1000 * WAD);
        t = bound(t, 0, 1000 * WAD);
        v = bound(v, 1, 1000 * WAD);
        uint256 r = 8_314_462_618_000_000_000;
        assertEq(gas.pressure(n, t, v), n * r * t / (WAD * v));
    }

    function test_collision_known() public view {
        (int256 v1, int256 v2) = collision.velocities(5 * WAD, int256(3 * WAD), 5 * WAD, -int256(WAD));
        assertEq(v1, -int256(WAD));
        assertEq(v2, int256(3 * WAD));
        (v1, v2) = collision.velocities(2 * WAD, int256(4 * WAD), 2 * WAD, 0);
        assertEq(v1, 0);
        assertEq(v2, int256(4 * WAD));
    }

    function test_collision_reverts() public {
        vm.expectRevert(ElasticCollision.ZeroMass.selector);
        collision.velocities(0, 0, WAD, 0);
        vm.expectRevert(ElasticCollision.Magnitude.selector);
        collision.velocities((uint256(1) << 120) + 1, 0, 1, 0);
    }

    function testFuzz_collision_matches_formula(uint256 m1, int256 u1, uint256 m2, int256 u2) public view {
        m1 = bound(m1, 1, 1000);
        m2 = bound(m2, 1, 1000);
        u1 = bound(u1, -1000, 1000);
        u2 = bound(u2, -1000, 1000);
        (int256 v1, int256 v2) = collision.velocities(m1, u1, m2, u2);
        int256 im1 = int256(m1);
        int256 im2 = int256(m2);
        assertEq(v1, (u1 * (im1 - im2) + 2 * im2 * u2) / (im1 + im2));
        assertEq(v2, (u2 * (im2 - im1) + 2 * im1 * u1) / (im1 + im2));
        int256 beforeMom = im1 * u1 + im2 * u2;
        int256 afterMom = im1 * v1 + im2 * v2;
        int256 gap = beforeMom > afterMom ? beforeMom - afterMom : afterMom - beforeMom;
        assertLt(gap, im1 + im2);
    }

    function test_kepler_known() public view {
        uint256 four = 39_478_417_604_357_434_475;
        uint256 g = 66_743_000;
        uint256 t2 = four * WAD / g;
        assertEq(kepler.periodSquared(WAD, WAD), t2);
        assertEq(kepler.period(WAD, 0), 0);
        assertGt(kepler.period(WAD, WAD), 0);
    }

    function test_kepler_reverts() public {
        vm.expectRevert(KeplersThirdLaw.ZeroMass.selector);
        kepler.periodSquared(0, WAD);
    }

    function testFuzz_kepler_matches_stepwise(uint256 mass, uint256 axis) public view {
        mass = bound(mass, 1, 1e12);
        axis = bound(axis, 0, 1e12);
        uint256 four = 39_478_417_604_357_434_475;
        uint256 g = 66_743_000;
        uint256 t = four * axis / WAD;
        t = t * axis / g;
        t = t * axis / mass;
        assertEq(kepler.periodSquared(mass, axis), t);
    }

    function test_energy_known() public view {
        assertEq(energy.energy(0), 0);
        assertEq(energy.energy(WAD), 89_875_517_873_681_764 * WAD);
        assertEq(energy.mass(energy.energy(12345)), 12345);
        assertEq(energy.mass(89_875_517_873_681_763), 0);
    }

    function test_energy_reverts() public {
        vm.expectRevert(MassEnergy.Overflow.selector);
        energy.energy(type(uint256).max);
    }

    function testFuzz_energy_inverse(uint256 mass) public view {
        mass = bound(mass, 0, type(uint256).max / 89_875_517_873_681_764);
        uint256 e = mass * 89_875_517_873_681_764;
        assertEq(energy.energy(mass), e);
        assertEq(energy.mass(e), mass);
    }

    function test_projectile_known() public view {
        assertEq(projectile.sinDeg(0), 0);
        assertEq(projectile.sinDeg(1), 17_452_406_437_283_513);
        assertEq(projectile.sinDeg(15), 258_819_045_102_520_762);
        assertEq(projectile.sinDeg(30), WAD / 2);
        assertEq(projectile.sinDeg(45), 707_106_781_186_547_524);
        assertEq(projectile.sinDeg(60), 866_025_403_784_438_647);
        assertEq(projectile.sinDeg(90), WAD);
        assertEq(projectile.sinDeg(180), 0);
        assertEq(projectile.sinDeg(150), WAD / 2);
        uint256 g = 9_806_650_000_000_000_000;
        assertEq(projectile.range(10 * WAD, 45), (100 * WAD) * WAD / g);
        assertEq(projectile.range(10 * WAD, 0), 0);
        assertEq(projectile.range(10 * WAD, 90), 0);
        assertEq(projectile.range(10 * WAD, 30), projectile.range(10 * WAD, 60));
    }

    function test_projectile_reverts() public {
        vm.expectRevert(ProjectileRange.AngleOutOfRange.selector);
        projectile.range(WAD, 91);
        vm.expectRevert(ProjectileRange.AngleOutOfRange.selector);
        projectile.sinDeg(181);
    }

    function testFuzz_projectile_symmetry_and_formula(uint256 speedU, uint256 angle) public view {
        uint256 v = bound(speedU, 0, 100) * WAD;
        angle = bound(angle, 0, 90);
        uint256 got = projectile.range(v, angle);
        assertEq(got, projectile.range(v, 90 - angle));
        uint256 v2 = v * v / WAD;
        uint256 ref = v2 * projectile.sinDeg(angle * 2) / 9_806_650_000_000_000_000;
        assertEq(got, ref);
        assertGe(projectile.range(v, 45), got);
    }

    function test_sin_monotone() public view {
        uint256 prev;
        for (uint256 d = 1; d <= 90; ++d) {
            uint256 s = projectile.sinDeg(d);
            assertGe(s, prev);
            prev = s;
        }
    }

    function _isqrt(uint256 n) private pure returns (uint256 lo) {
        uint256 hi = n < type(uint128).max ? n : type(uint128).max;
        while (lo < hi) {
            uint256 mid = (lo + hi + 1) >> 1;
            if (mid > n / mid) hi = mid - 1;
            else lo = mid;
        }
    }
}
