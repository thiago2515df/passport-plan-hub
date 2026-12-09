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

class FlexibleFlightParserTests(unittest.TestCase):
    def test_explicit_sections_do_not_swap_legs(self):
        from flight_image_local import flexible_read
        r=flexible_read("IDA 08/02/2027\nVOO LA 4567\nORIGEM BSB\nDESTINO SSA\nSAIDA 08:55\n"
                        "VOLTA 10/02/2027\nORIGEM SSA\nDESTINO BSB\nCHEGADA 13:30")
        out,back=r["legs"]
        self.assertEqual((out["direction"],out["departureDate"],out["departure"],out["arrival"]),
                         ("out","2027-02-08","08:55",None))
        self.assertEqual((back["direction"],back["departureDate"],back["departure"],back["arrival"]),
                         ("back","2027-02-10",None,"13:30"))
        self.assertIsNone(r["totalPrice"])

    def test_route_and_one_clock_without_airline_template(self):
        from flight_image_local import flexible_read
        words=[("BSB",50,118,32,15),("JPA",460,119,31,15),("20:45",52,80,46,18)]
        r=flexible_read("VOO\n20:45\nBSB\nJPA", words)
        leg,=r["legs"]
        self.assertEqual((leg["from"],leg["to"],leg["departure"],leg["arrival"]),("BSB","JPA","20:45",None))

    def test_unclear_clock_and_unrelated_document(self):
        from flight_image_local import flexible_read
        words=[("BSB",50,118,32,15),("JPA",460,119,31,15),("20:45",52,80,46,18),("20:55",48,80,46,18)]
        leg,=flexible_read("VOO\nBSB\nJPA", words)["legs"]
        self.assertIsNone(leg["departure"])
        self.assertIsNone(flexible_read("REUNIAO\nBSB JPA\n20:45",words))

    def test_merge_by_labeled_clocks_and_leave_unverified_fields_blank(self):
        from flight_image_local import flexible_read, reconcile
        s="VOLTA 10/02/2027\nORIGEM SSA\nDESTINO BSB\nSAIDA 11:30\nCHEGADA 13:30\nVOO"
        a=generic_read(s); b=flexible_read(s)
        leg,=reconcile(a,b)["legs"]
        self.assertEqual((leg["from"],leg["to"],leg["departureDate"]),("SSA","BSB","2027-02-10"))
        self.assertIsNone(leg["flightNumber"])

    def test_never_overwrites_existing_route(self):
        from flight_image_local import flexible_read, reconcile
        a=generic_read("GOL\n10:00 1H30 11:30\nBSB DIRETO SSA")
        b=flexible_read("VOO\nORIGEM BSB\nDESTINO SDU\nSAIDA 10:00\nCHEGADA 11:30")
        leg,=reconcile(a,b)["legs"]
        self.assertEqual((leg["from"],leg["to"]),("BSB","SSA"))

    def test_existing_azul_connection_keeps_both_segments(self):
        from flight_image_local import parse_azul_connection
        trip = (
            "IDA 20 DEZ 2026 NVT VCP BSB\nCHEGADA 20 DEZ 2026 | 3H30\n"
            "AZUL AD 2861\n19:50 NVT NAVEGANTES\n21:00 VCP VIRACOPOS\n"
            "AZUL AD 4978\n21:45 VCP VIRACOPOS\n23:20 BSB BRASILIA"
        )
        first,last = parse_azul_connection(trip)["legs"]
        self.assertEqual((first["flightNumber"],last["flightNumber"]),("AD 2861","AD 4978"))
        self.assertEqual((first["to"],last["from"],first["journeyDuration"]),("VCP","VCP","3h 30min"))

    def test_no_prices_inferred_from_unlabeled_currency(self):
        from flight_image_local import flexible_read
        r=flexible_read("VOLTA\nVOO\nORIGEM BSB\nDESTINO JPA\nCHEGADA 23:25\nR$ 130,00")
        self.assertIsNone(r["totalPrice"])

    def test_misread_total_never_becomes_destination(self):
        from flight_image_local import flexible_read
        r = flexible_read("VOO\nSAIDA 08:55\nTO TAL BRL 535,31")
        self.assertIsNotNone(r)
        self.assertIsNone(r["legs"][0]["to"])

if __name__ == "__main__":
    unittest.main()
