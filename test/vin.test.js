import test from "node:test";
import assert from "node:assert/strict";
import { readVinReply, lookupVin } from "../web/vin.js";
import { scan, demoLink } from "../web/obd.js";
import { carForScan, initialCar, newCar, storeCar, vehicleKey } from "../web/garage.js";

const vin = "ZZZTEST10LA000001", secondVin = "ZZZTEST12LA000002";
const fixtureVehicle = { year: "2020", make: "Example", model: "Hatchback", transmission: "Automatic" };
const hex = n => n.toString(16).toUpperCase().padStart(2,"0");
function canVin(value, ecu = "7E8") {
  const data = [0x49,2,1,...Buffer.from(value)];
  const chunks = [[0x10,data.length,...data.slice(0,6)], [0x21,...data.slice(6,13)], [0x22,...data.slice(13)]];
  return chunks.map(chunk => ecu + " " + chunk.map(hex).join(" ")).join("\r");
}
function legacyVin(value) {
  const bytes = [0,0,0,...Buffer.from(value)];
  return Array.from({length:5}, (_,i) => [0x49,2,i+1,...bytes.slice(i*4,i*4+4)].map(hex).join(" "));
}
function reader(reply, calls = []) {
  return { command(cmd) {
    calls.push(cmd);
    return cmd === "0902" ? reply : demoLink.command(cmd);
  } };
}
function localStorageMock() {
  const entries = new Map();
  return { entries, setItem:(k,v) => entries.set(k,v), getItem:k => entries.get(k) ?? null };
}

test("11-bit, 29-bit and legacy ECUs return the same complete Mode 09 VIN", () => {
  assert.equal(readVinReply(canVin(vin),6).vin,vin);
  assert.equal(readVinReply(canVin(vin,"18 DA F1 10"),7).vin,vin);
  assert.equal(readVinReply(legacyVin(vin).reverse().join("\r"),3).vin,vin);
  assert.equal(readVinReply(canVin(vin) + "\r7E9 03 7F 09 12",6).vin,vin);
  assert.equal(readVinReply(canVin(vin) + "\r" + canVin(vin,"7E9"),6).vin,vin);
});

test("damaged, ambiguous and conflicting VIN replies cannot identify a vehicle", () => {
  for (const invalid of [legacyVin(vin).slice(1), [...legacyVin(vin),legacyVin(vin)[0]], legacyVin(vin.replace("A","I"))]) {
    assert.throws(() => readVinReply(invalid.join("\r"),4));
  }
  assert.throws(() => readVinReply(canVin(vin).split("\r").slice(0,2).join("\r"),6));
  assert.throws(() => readVinReply(canVin(vin).replace("49 02 01","49 02 02"),6));
  assert.deepEqual(readVinReply(canVin(vin) + "\r" + canVin(secondVin,"7E9"),6),{state:"conflict"});
});

const response = row => ({ ok:true, json:async () => ({ Results:[row] }) });
const vpic = { VIN:"ZZZTEST1*LA", Make:"Example", ModelYear:"2020", Model:"Hatchback", TransmissionStyle:"Automatic", ErrorCode:"6,14" };

test("vPIC lookup sends a descriptor, tolerates the manufacturer's unused position and requires a unique complete result", async () => {
  const vehicle = await lookupVin(vin,(url,opts) => {
    assert.equal(url,"https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues/ZZZTEST1*LA?format=json");
    assert.equal(opts.credentials,"omit");
    return response(vpic);
  });
  assert.deepEqual(vehicle,fixtureVehicle);
  for (const changes of [{ Model:"" },{ ErrorCode:"6,7" },{ PossibleValues:"(5:A,B)" },{ VIN:"WRONG" }]) {
    assert.equal(await lookupVin(vin,() => response({...vpic,...changes})),null);
  }
  await lookupVin("ZZ9TEST10LA123456", url => {
    assert.ok(url.includes("/ZZ9TEST1*LA123?") && !url.includes("456"));
    return response(vpic);
  });
});

test("Scan vehicle identifies the connected vehicle and overrides a stale profile", async () => {
  const report = await scan(reader(canVin(vin)),{},undefined, async input => {
    assert.equal(input,vin);
    return fixtureVehicle;
  });
  assert.equal(report.identity.vehicle.model,"Hatchback");
  assert.ok(report.raw.find(r => r.command === "0902"));
  for (const detected of [{year:"2014",make:"Toyota",model:"Camry"}, {...fixtureVehicle,transmission:"Manual/Standard"}]) {
    const other = await scan(reader(canVin(secondVin)),{...fixtureVehicle,knownVin:vin,knownVehicle:fixtureVehicle},undefined,async () => detected);
    assert.deepEqual(other.identity.vehicle,detected);
  }
});

test("offline, unreadable or conflicting VINs retain fault results and keep the previous vehicle identity separate", async () => {
  const known = {...fixtureVehicle,knownVin:vin,knownVehicle:fixtureVehicle};
  const cached = await scan(reader(canVin(vin)),known,undefined,assert.fail);
  assert.equal(cached.identity.state,"decoded");
  assert.deepEqual(cached.identity.vehicle, fixtureVehicle);
  for (const [reply,state] of [["NO DATA","unavailable"],[canVin(secondVin),"read"],[canVin(vin)+"\r"+canVin(secondVin,"7E9"),"conflict"]]) {
    const report = await scan(reader(reply),known,undefined,async () => { throw Error("Offline"); });
    assert.equal(report.identity.state,state);
    assert.ok(report.results.some(r => r.codes.length));
  }
});

test("only a vehicle scan with a matching VIN can create or restore a garage profile", () => {
  const baseline = newCar(fixtureVehicle);
  const identity = {state:"decoded", vin, vehicle:fixtureVehicle};
  const scanned = {source:"vehicle", connection:"usb", identity};
  for (const car of [
    newCar(), baseline, {...baseline, vin}, {...baseline, report:scanned},
    {...baseline, vin, report:{...scanned, source:"demo", connection:"demo"}},
    {...baseline, vin, report:{...scanned, connection:"demo"}},
    {...baseline, vin:secondVin, report:scanned},
    {...baseline, vin, report:{...scanned, identity:{state:"conflict"}}},
    {...baseline, vin, report:{...scanned, identity:{state:"unavailable", vin}}}
  ]) {
    const store = localStorageMock();
    storeCar(store, car);
    assert.equal(store.entries.size, 0);
    const key = vehicleKey(car);
    store.setItem("glitchshift-odb.garage.selected", key);
    store.setItem("glitchshift-odb.garage." + key, JSON.stringify(car));
    assert.deepEqual(initialCar(store), newCar());
    assert.equal(store.entries.size, 2);
  }
  for (const connection of ["usb", "wifi", "ble"]) {
    const store = localStorageMock();
    const car = {...newCar(), vin, report:{...scanned, connection, identity:{state:"read", vin}}};
    storeCar(store, car);
    assert.deepEqual(initialCar(store), car);
  }
});

test("two VINs with the same model keep separate garage records, recordings keys and offline profiles", () => {
  const store = localStorageMock();
  const id = { state:"decoded",vin,vehicle:fixtureVehicle };
  const manual = newCar(fixtureVehicle);
  manual.alerts.push("Manual warning");
  storeCar(store,manual);
  const first = carForScan(store,manual,id);
  first.alerts.push("First car only");
  first.profile.region = "Example region";
  first.report = { source:"vehicle", connection:"usb", identity:id };
  storeCar(store,first);
  const second = carForScan(store,first,{ ...id,vin:secondVin });
  second.report = { ...first.report, identity:{ ...id, vin:secondVin } };
  assert.deepEqual(second.alerts,[]);
  assert.equal(second.profile.region,"");
  assert.notEqual(vehicleKey(first),vehicleKey(second));
  storeCar(store,second);
  assert.equal(initialCar(store).vin,secondVin);
  const again = carForScan(store,second,id);
  assert.equal(again.profile.region,"Example region");
  assert.deepEqual(again.alerts,["First car only"]);
  assert.equal(again.report.identity.vin,vin);
  assert.equal(carForScan(store,first,{state:"unavailable"}).vin,undefined);
});
