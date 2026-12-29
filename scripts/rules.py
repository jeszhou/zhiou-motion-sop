"""只读统计返工记录，按规则统计次数和不同项目数。"""
import csv
import argparse
from collections import Counter, defaultdict

p = argparse.ArgumentParser(description=__doc__)
p.add_argument("log")
counts, projects = Counter(), defaultdict(set)
with open(p.parse_args().log,encoding="utf-8-sig",newline="") as f:
    rows=csv.DictReader(f)
    if rows.fieldnames != ["project","rule","second","reason"]:
        raise SystemExit("请用空白流水账的表头")
    for n,row in enumerate(rows,2):
        if not all(row.values()) or None in row:
            raise SystemExit(f"第 {n} 行缺内容或字段过多")
        key=row["rule"].strip()
        counts[key]+=1
        projects[key].add(row["project"].strip())
print("规则编号 | 次数 | 涉及项目数")
for rule,count in counts.most_common():
    print(rule, count, len(projects[rule]), sep=" | ")
print("合计",sum(counts.values()),"条")
