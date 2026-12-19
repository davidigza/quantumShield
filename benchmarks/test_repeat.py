import unittest
from repeat import parse, summarize

NATIVE = "keygen ns p50=1 p95=4\nparse+encap ns p50=2 p95=5\ndecap ns p50=3 p95=6"
NODE = "bytes 81014 gzip 24218\ninitialize ms 8.53\n" + NATIVE.replace("=", " ")


class SeriesTests(unittest.TestCase):
    def test_formats(self):
        node = parse(NODE, node=True)
        self.assertEqual(node["initializeMs"], 8.53)
        for key, value in parse(NATIVE).items():
            self.assertEqual(node[key], value)

    def test_invalid(self):
        for text in (NODE.replace("8.53", "nan"), NODE.replace("p50 1", "p50 7"),
                     NODE.split("decap")[0], NODE + "\nextra"):
            with self.assertRaises(ValueError):
                parse(text, node=True)

    def test_summary(self):
        rows = [{"ns": n} for n in [7, 3, 10, 4, 1]]
        self.assertEqual(summarize(rows)["ns"], {"min": 1, "median": 4, "max": 10})
        with self.assertRaises(ValueError):
            summarize(rows[:-1])


if __name__ == "__main__":
    unittest.main()
