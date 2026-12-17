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

    def test_reservation_summary_reads_both_dates_clocks_and_total(self):
        from flight_image_local import reservation_rows
        r = reservation_rows(
            "SUA RESERVA\nAEREO R$ 930,13\n"
            "SEX, 22 JAN 2027 (2 ADULTOS)\nBSB (BRASILIA) → BPS(PORTO SEGURO)\n09:40 11:10\n"
            "TER, 26 JAN 2027 (2 ADULTOS)\nBPS (PORTO SEGURO) — BSB (BRASILIA)\n17:30 23:25\n"
            "TAXAS BRL 161,05\n— BRL 934,13", "TOTAL\nBRL 934,13")
        self.assertEqual([(l["direction"], l["from"], l["to"], l["departureDate"], l["departure"], l["arrival"])
                          for l in r["legs"]], [
            ("out", "BSB", "BPS", "2027-01-22", "09:40", "11:10"),
            ("back", "BPS", "BSB", "2027-01-26", "17:30", "23:25")])
        self.assertEqual(r["totalPrice"], 934.13)
        self.assertIsNone(r["perPersonPrice"])
        self.assertTrue(all(l["flightNumber"] is None and l["stops"] is None for l in r["legs"]))

    def test_reservation_summary_does_not_take_clocks_from_next_leg(self):
        from flight_image_local import reservation_rows
        r = reservation_rows(
            "22 JAN 2027\nCWB (CURITIBA) > BSB (BRASILIA)\n09:40\n"
            "26 JAN 2027\nBSB (BRASILIA) > SSA (SALVADOR)\n17:30 23:25", "")
        first, second = r["legs"]
        self.assertIsNone(first["departure"])
        self.assertIsNone(first["arrival"])
        self.assertEqual(second["departure"], "17:30")
        self.assertEqual([first["direction"], second["direction"]], ["unknown", "unknown"])


    def test_gol_badge_requires_text_not_just_an_orange_circle(self):
        from unittest.mock import patch
        from PIL import Image, ImageDraw
        from flight_image_local import read_gol_badge
        crop = Image.new("RGB", (40, 40), "white")
        ImageDraw.Draw(crop).ellipse((7, 7, 33, 33), fill=(255, 89, 0))
        with patch("flight_image_local.ocr", return_value="AZUL"):
            self.assertFalse(read_gol_badge(crop))
        with patch("flight_image_local.ocr", return_value=" GOL "):
            self.assertTrue(read_gol_badge(crop))
            self.assertFalse(read_gol_badge(Image.new("RGB", (40, 40), "white")))

    def test_reservation_airline_uses_only_the_matching_route_row(self):
        from unittest.mock import patch
        from PIL import Image
        from flight_image_local import enrich_reservation_airline, generic_leg
        image = Image.new("RGB", (400, 420), "white")
        first = generic_leg("out", None, None, "BSB", "BPS")
        second = generic_leg("back", None, None, "BPS", "BSB")
        words = [("BSB", 583, 526, 88, 38), ("BPS(PORTO", 1096, 528, 234, 47),
                 ("BPS", 582, 870, 86, 38), ("BSB", 1146, 870, 87, 38)]
        with patch("flight_image_local.read_gol_badge", side_effect=[True, False]):
            enrich_reservation_airline(image, {"legs": [first, second]}, words)
        self.assertEqual(first["airline"], "GOL Linhas Aéreas")
        self.assertIsNone(second["airline"])


    def test_operator_card_reads_only_the_printed_flight_and_fare(self):
        from unittest.mock import patch
        from PIL import Image
        from flight_image_local import operator_card_read
        words = [
            ("IDA",216,86,58,28),("BSB",665,86,66,29),("NVT",1581,86,69,28),
            ("SEG",213,156,54,28),("18",269,148,37,25),("OUT",322,149,50,24),("2027",395,148,77,25),
            ("1",917,318,10,24),("PARADA",991,318,104,27),("LIGHT",1757,326,97,29),
            ("OPERADORA",1928,330,173,37),("04:30",636,359,120,34),("09:25",1375,359,118,34),
            ("04:55",976,394,86,26),("BRL",1741,386,64,28),("491.56",1842,386,118,29),
            ("ECONOMICA",2407,399,166,28),("G3",120,33,20,20),("1682",140,33,50,20),
        ]
        with patch("flight_image_local.ocr", return_value="G3 - 1830 +1"):
            result = operator_card_read(Image.new("RGB", (924,167),"white"),words)
        leg, = result["legs"]
        self.assertEqual({k:leg[k] for k in ("direction","airline","flightNumber","departureDate","from","to","departure","arrival","stops","farePrice")}, {
            "direction":"out","airline":"GOL Linhas Aéreas","flightNumber":"G3 1830","departureDate":"2027-10-18",
            "from":"BSB","to":"NVT","departure":"04:30","arrival":"09:25","stops":"1 parada","farePrice":491.56})
        self.assertIsNone(leg["arrivalDate"])
        self.assertIsNone(result["totalPrice"])

    def test_search_example_is_not_a_flight_number(self):
        from flight_image_local import text_fields
        self.assertIsNone(text_fields("BUSCAR VOO (EX.: G3 1682)\nORIGEM: BSB\nDESTINO: NVT")["flightNumber"])


if __name__ == "__main__":
    unittest.main()
