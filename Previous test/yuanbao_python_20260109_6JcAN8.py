import pandas as pd
import requests
from docx import Document
from docx.shared import Inches
from io import BytesIO

# 读取Excel数据
df = pd.read_excel('测试公众号排版 谷歌链接.xlsx', sheet_name='Sheet1', header=None)
df.columns = ['field', 'value']

# 将数据转换为字典格式
data = {}
current_expert = None
for idx, row in df.iterrows():
    if row['field'] == '专家姓名':
        current_expert = row['value']
        data[current_expert] = {}
    else:
        data[current_expert][row['field']] = row['value']

# 创建Word文档
doc = Document()
doc.add_heading('专家信息整理', 0)

for expert_name, info in data.items():
    # 添加专家信息区块
    doc.add_paragraph(f"【{expert_name}｜{info.get('所属机构', '暂无公开信息')}】")
    doc.add_paragraph()  # 空行
    
    # 插入图片
    try:
        img_url = info['头像照片']
        response = requests.get(img_url)
        img_bytes = BytesIO(response.content)
        doc.add_picture(img_bytes, width=Inches(1.25))
        doc.add_paragraph()  # 空行
    except Exception as e:
        doc.add_paragraph("【照片】")
        doc.add_paragraph(f"（图片加载失败：{str(e)}）")
        doc.add_paragraph()  # 空行
    
    # 添加能力简介
    doc.add_paragraph("【能力简介】")
    doc.add_paragraph(info.get('主要能力', '暂无公开信息'))
    doc.add_paragraph()  # 空行
    
    # 添加过往合作情况
    doc.add_paragraph("【过往合作情况】")
    doc.add_paragraph(info.get('过往合作情况', '暂无公开信息'))

# 保存文档
doc.save("专家信息整理（含图片）.docx")
print("专家信息整理（含图片）.docx 已生成")
