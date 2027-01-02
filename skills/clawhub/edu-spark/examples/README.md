# Examples

Generate sample lessons locally:

```bash
python3 ../edu_spark.py make --topic "鸡兔同笼" --heads 12 --feet 34 --out chicken-rabbit.html
python3 ../edu_spark.py make --topic "静夜思" --out jingyesi.html
python3 ../edu_spark.py make --topic "分数加减法" --grade 5 \
  --points "先通分;再相加;最后约分" --question "1/2 + 1/3 = ?" \
  --answer "5/6" --choices "2/5,5/6,1/6,2/6" --out fractions.html
```

The flagship family demo is `../index.html` — open it on a phone.
