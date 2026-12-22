import test from "node:test";
import assert from "node:assert/strict";
import { cabe, horariosLivres } from "../app/lib/horarios";
import { agora, diaValido, minutosEntre, somarDias, somarMes } from "../app/lib/datas";
import { normalizarTelefone, paraCentavos, paraMinutos } from "../app/lib/formato";

const exp = { inicioMin: 540, fimMin: 1080, pausaInicio: 720, pausaFim: 780 };

test("respeita pausa, fim do expediente e ocupados", () => {
  assert.deepEqual(horariosLivres(exp, [{ inicioMin: 600, fimMin: 660 }], 60, 60), [540, 660, 780, 840, 900, 960, 1020]);
});
test("atendimentos encostados não conflitam; um minuto dentro conflita", () => {
  assert.ok(cabe({ inicioMin: 660, fimMin: 720 }, exp, [{ inicioMin: 600, fimMin: 660 }]));
  assert.ok(!cabe({ inicioMin: 659, fimMin: 719 }, exp, [{ inicioMin: 600, fimMin: 660 }]));
});
test("corta horários passados e dia fechado", () => {
  assert.deepEqual(horariosLivres(exp, [], 60, 60, 961), [1020]);
  assert.deepEqual(horariosLivres(null, [], 60, 60), []);
});
test("datas e fuso", () => {
  assert.deepEqual(agora("America/Sao_Paulo", new Date("2026-12-23T01:30:00Z")), { dia: "2026-12-22", min: 1350 });
  assert.equal(somarDias("2026-12-31", 1), "2027-01-01");
  assert.equal(somarMes("2026-12", 1), "2027-01");
  assert.equal(minutosEntre({ dia: "2026-12-22", min: 1400 }, { dia: "2026-12-23", min: 20 }), 60);
  assert.ok(!diaValido("2026-02-30"));
});
test("valores digitados", () => {
  assert.equal(paraCentavos("1.234,56"), 123456);
  assert.equal(paraCentavos("R$ 80"), 8000);
  assert.equal(paraCentavos("-5"), null);
  assert.equal(paraCentavos("abc"), null);
  assert.equal(normalizarTelefone("+55 (51) 99999-1234"), "51999991234");
  assert.equal(normalizarTelefone("999"), null);
  assert.equal(paraMinutos("25:00"), null);
});
