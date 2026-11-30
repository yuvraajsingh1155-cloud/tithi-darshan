"""Offline regression tests for nationwide Indian populated places catalog."""
from __future__ import annotations
import sys
import unittest
from pathlib import Path

ROOT=Path(__file__).resolve().parent.parent
sys.path.insert(0,str(ROOT/"scripts"))
import build_locations as locations

class LocationCatalogTests(unittest.TestCase):
    def sample(self):
        row=[""]*19
        row[0]="1271234"
        row[1]="Hardoi"
        row[3]="हरदोई,Hardoi"
        row[4]="27.3947"
        row[5]="80.1317"
        row[6]="P"
        row[7]="PPL"
        row[8]="IN"
        row[10]="36"
        row[11]="001"
        row[14]="100000"
        return row

    def test_every_state_or_ut_mapped(self):
        declared={state["code"] for state in locations.STATES}
        self.assertEqual(36,len(declared))
        self.assertEqual(declared,set(locations.REGION_CODES.values()))

    def test_location_is_assigned_to_real_state_and_district(self):
        place=locations.parse_row(self.sample(),{"IN.36.001":"Hardoi District"})
        self.assertIsNotNone(place)
        state,row=place
        self.assertEqual("UP",state)
        self.assertEqual("Hardoi District",row[2])
        self.assertEqual("हरदोई",row[6])
        self.assertEqual(8,len(row))

    def test_excludes_ghost_towns_and_wrong_country(self):
        row=self.sample()
        row[7]="PPLH"
        self.assertIsNone(locations.parse_row(row,{}))
        row[7]="PPL"
        row[8]="PK"
        self.assertIsNone(locations.parse_row(row,{}))

    def test_keeps_same_name_with_distinct_geonames_ids(self):
        row=self.sample()
        first=locations.parse_row(row,{})
        row[0]="9999999"
        row[11]="002"
        second=locations.parse_row(row,{})
        self.assertNotEqual(first[1][0],second[1][0])

    def test_rejects_coordinates_outside_country_bounds(self):
        row=self.sample()
        row[4]="51.5"
        self.assertIsNone(locations.parse_row(row,{}))

if __name__=="__main__":
    unittest.main()
