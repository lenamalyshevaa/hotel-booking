"""Экспорт отчётов: значения от пользователей не должны становиться формулами Excel."""

import zipfile
from decimal import Decimal

from app.services.export import Column, safe_cell, to_csv, to_excel

COLUMNS = [Column("Категория"), Column("Выручка, руб.", "money", total=True)]
EVIL = '=HYPERLINK("http://evil.example","Открыть")'


def test_safe_cell_escapes_formula_start():
    for text in ["=1+1", "+1", "-1+2", "@SUM(A1)"]:
        assert safe_cell(text) == "'" + text


def test_safe_cell_keeps_normal_text_and_numbers():
    assert safe_cell("Люкс") == "Люкс"
    # Отрицательное число в колонке суммы остаётся числом
    assert safe_cell(Decimal("-5.00")) == "-5.00"
    assert safe_cell(3) == "3"


def test_csv_escapes_category_name():
    text = "".join(to_csv(COLUMNS, [[EVIL, Decimal("100.00")]]))
    assert "'=HYPERLINK" in text
    assert "\n=HYPERLINK" not in text


def test_excel_writes_category_name_as_text():
    file = to_excel("Отчёт", "Отчёт", COLUMNS, [[EVIL, Decimal("100.00")]])
    sheet = zipfile.ZipFile(file).read("xl/worksheets/sheet1.xml").decode()
    # Единственная формула на листе: SUM в строке «Итого»
    assert "HYPERLINK" not in sheet
    assert "<f>SUM(B4:B4)</f>" in sheet
