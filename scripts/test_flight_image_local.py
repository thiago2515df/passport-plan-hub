import unittest
from flight_image_local import generic_read

class LocalFlightParserTests(unittest.TestCase):
    def test_compact_card_with_separate_status(self):
        result = generic_read("LATAMPASS SEG.5 ABR-LA4570\n20:45 2H40 23:25\nBSB A JPA\nBRASILIA DIRETO JOAO PESSOA")
        leg, = result["legs"]
        self.assertEqual([leg[k] for k in ("from","to","departure","arrival","duration","stops","flightNumber")],
                         ["BSB","JPA","20:45","23:25","2h 40min","Direto","LA 4570"])
        self.assertIsNone(leg["departureDate"])
        self.assertIsNone(result["totalPrice"])

    def test_old_compact_gol_layout(self):
        result = generic_read("GOL\n10:00 1H30 11:30\nBSB DIRETO SSA")
        leg, = result["legs"]
        self.assertEqual((leg["from"], leg["to"], leg["stops"]), ("BSB","SSA","Direto"))
        self.assertIsNone(leg["flightNumber"])

    def test_does_not_guess_direct_or_apply_another_card_status(self):
        result = generic_read("LATAM\n20:45 2H40 23:25\nBSB JPA\n10:00 1H30 11:30\nJPA SSA\n1 PARADA")
        first, second = result["legs"]
        self.assertIsNone(first["stops"])
        self.assertEqual(second["stops"], "1 parada")

    def test_unrelated_schedule_is_rejected(self):
        self.assertIsNone(generic_read("QUADRO DE AULAS\n10:00 2H 12:00\nABC DEF\nSALA 2"))

if __name__ == "__main__":
    unittest.main()
