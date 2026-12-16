"""Выгрузка таблицы отчёта в CSV и Excel.

Отчёты сами считают данные, а здесь только запись в файл. Так один код
форматирования используется для всех отчётов, а не копируется в каждый.
"""

import csv
from io import BytesIO, StringIO
from typing import NamedTuple

import xlsxwriter
from xlsxwriter.utility import xl_col_to_name


# Если ячейка CSV начинается с одного из этих символов, Excel считает её
# формулой. Тогда название категории вроде =HYPERLINK("http://...") станет
# рабочей ссылкой в отчёте у менеджера (CSV injection).
FORMULA_CHARS = ("=", "+", "-", "@", "\t", "\r")


def safe_cell(value) -> str:
    """Текст для CSV: перед «опасным» первым символом ставим апостроф,
    и Excel покажет значение как обычный текст."""
    # Числа не трогаем: «-5» в колонке суммы это число, а не формула
    if not isinstance(value, str):
        return str(value)
    if value.startswith(FORMULA_CHARS):
        return "'" + value
    return value


class Column(NamedTuple):
    title: str
    # text: обычный текст, int: целое число, money: сумма с двумя знаками
    kind: str = "text"
    # Считать ли сумму колонки в строке «Итого»
    total: bool = False


def to_csv(columns: list[Column], rows: list[list], total_row: list | None = None):
    """Генератор строк CSV: отдаём файл частями через StreamingResponse,
    а не собираем его целиком в памяти."""
    output = StringIO()
    writer = csv.writer(output, delimiter=";")

    def take() -> str:
        text = output.getvalue()
        output.seek(0)
        output.truncate(0)
        return text

    # BOM в начале файла, чтобы Excel открыл кириллицу в UTF-8 без кракозябр.
    yield "﻿"
    writer.writerow([column.title for column in columns])
    yield take()
    for row in rows:
        writer.writerow([safe_cell(value) for value in row])
        yield take()
    if total_row is not None:
        writer.writerow([safe_cell(value) for value in total_row])
        yield take()


def to_excel(title: str, sheet_name: str, columns: list[Column], rows: list[list]) -> BytesIO:
    """Файл .xlsx: заголовок отчёта, шапка таблицы, данные и строка «Итого»
    с формулами SUM по колонкам, у которых total=True."""
    output = BytesIO()
    workbook = xlsxwriter.Workbook(output, {"in_memory": True})
    sheet = workbook.add_worksheet(sheet_name)

    title_format = workbook.add_format({"bold": True, "font_size": 14})
    header_format = workbook.add_format({"bold": True, "bg_color": "#D9E1F2", "border": 1})
    formats = {
        "text": workbook.add_format({"border": 1}),
        "int": workbook.add_format({"border": 1, "num_format": "#,##0"}),
        "money": workbook.add_format({"border": 1, "num_format": "#,##0.00"}),
    }
    total_formats = {
        "text": workbook.add_format({"bold": True, "border": 1}),
        "int": workbook.add_format({"bold": True, "border": 1, "num_format": "#,##0"}),
        "money": workbook.add_format({"bold": True, "border": 1, "num_format": "#,##0.00"}),
    }

    sheet.write(0, 0, title, title_format)
    sheet.write_row(2, 0, [column.title for column in columns], header_format)

    first_row = 3
    row_index = first_row
    for row in rows:
        for col_index, (column, value) in enumerate(zip(columns, row)):
            if value is None:
                sheet.write_blank(row_index, col_index, None, formats[column.kind])
            elif column.kind == "text":
                # write_string, а не write: write сам превращает строку
                # на «=» в формулу, а здесь пользовательские данные
                sheet.write_string(row_index, col_index, str(value), formats[column.kind])
            else:
                sheet.write_number(row_index, col_index, float(value), formats[column.kind])
        row_index += 1

    sheet.write(row_index, 0, "Итого", total_formats["text"])
    for col_index, column in enumerate(columns):
        if col_index == 0:
            continue
        cell_format = total_formats[column.kind]
        if not column.total:
            sheet.write_blank(row_index, col_index, None, cell_format)
        elif rows:
            # Номера строк в формуле Excel начинаются с 1, а у нас с 0
            letter = xl_col_to_name(col_index)
            sheet.write_formula(
                row_index,
                col_index,
                f"=SUM({letter}{first_row + 1}:{letter}{row_index})",
                cell_format,
            )
        else:
            sheet.write_number(row_index, col_index, 0, cell_format)

    # Ширина колонки по самому длинному значению, но не уже 12 символов
    for col_index, column in enumerate(columns):
        values = [column.title] + [str(row[col_index]) for row in rows]
        sheet.set_column(col_index, col_index, max(12, max(len(v) for v in values) + 2))

    workbook.close()
    output.seek(0)
    return output
