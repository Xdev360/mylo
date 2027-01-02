import re,html,json,os,glob
OUT='/home/claude/mylo/mylo-app/public/books';os.makedirs(OUT,exist_ok=True)
SKIP=re.compile(r'(imprint|titlepage|colophon|uncopyright|endnotes|loi|dedication|toc|cover|halftitle)')
B=[
('meditations','marcus-aurelius_meditations_george-long',None,'Meditations','Marcus Aurelius','about 170','Calm','Notes an emperor wrote to himself about staying calm, doing the work and not minding other people too much.'),
('money','p-t-barnum_the-art-of-money-getting',None,'The Art of Money Getting','P. T. Barnum','1880','Money','Twenty short rules on earning, keeping and not owing. Blunt, and funny in places.'),
('reliance','ralph-waldo-emerson_essays',['self-reliance','compensation','friendship','prudence'],'Self-Reliance','Ralph Waldo Emerson','1841','Confidence','Four essays. The first asks one thing of you: trust your own mind before you borrow someone else’s.'),
('franklin','benjamin-franklin_the-autobiography-of-benjamin-franklin',None,'The Autobiography','Benjamin Franklin','1791','Habits','How a printer’s apprentice built his habits one at a time, with a chart he marked every night.'),
('shortness','seneca_dialogues_aubrey-stewart',['on-the-shortness-of-life','on-a-happy-life','on-peace-of-mind'],'On the Shortness of Life','Seneca','about 49','Time','You have enough time, he says. You are giving it away. Three letters on spending it better.'),
('enchiridion','epictetus_short-works_george-long',['the-enchiridion'],'The Enchiridion','Epictetus','about 125','Calm','A handbook by a man who was born a slave: what is up to you, what is not, and how to tell.'),
('slavery','booker-t-washington_up-from-slavery',None,'Up from Slavery','Booker T. Washington','1901','Learning','He walked hundreds of miles to get to school, then built one.'),
('douglass','frederick-douglass_narrative-of-the-life-of-frederick-douglass',None,'The Life of Frederick Douglass','Frederick Douglass','1845','Learning','He taught himself to read when it was against the law, and it set him free.'),
('equiano','olaudah-equiano_the-interesting-narrative-of-the-life-of-olaudah-equiano',None,'The Life of Olaudah Equiano','Olaudah Equiano','1789','Lives','From a village in what is now Nigeria, across the sea and back to freedom, in his own words.'),
('prophet','khalil-gibran_the-prophet',None,'The Prophet','Kahlil Gibran','1923','Love','A man about to leave a city answers its questions: on love, work, children, giving and time.'),
('tao','laozi_tao-te-ching_james-legge',['tao-te-ching'],'Tao Te Ching','Laozi','about 400 BC','Calm','Eighty-one tiny chapters on doing less and getting further.'),
('walden','henry-david-thoreau_walden',None,'Walden','Henry David Thoreau','1854','Focus','He moved to a cabin by a pond to find out what he could live without.')]
def clean(t):
    t=re.sub(r'<a[^>]*epub:type="noteref"[^>]*>.*?</a>','',t,flags=re.S);t=re.sub(r'<br\s*/?>',' ',t);t=html.unescape(re.sub(r'<[^>]+>','',t));t=t.replace('\u2060','').replace('\u200a',' ').replace('\ufeff','').replace('\u00a0',' ');return re.sub(r'\s+',' ',t).strip()
def order(d):
    o=open(f'{d}/src/epub/content.opf').read();m=dict()
    for x in re.findall(r'<item [^>]+>',o):
        i=re.search(r' id="([^"]+)"',x).group(1);h=re.search(r'href="([^"]+)"',x).group(1);m[i]=h
    return [m[i] for i in re.findall(r'<itemref[^>]*idref="([^"]+)"',o)]
def sents(t):
    a=re.findall(r'.+?(?:[.?!;:][”’"]?(?=\s)|$)\s*',t);r=[]
    for s in a:
        s=s.strip()
        if not s: continue
        if r and len(r[-1])<28: r[-1]+=' '+s
        else: r.append(s)
    return r or [t]
MAX=640;idx=[]
for id,d,only,t,by,yr,tag,ab in B:
    pages=[];chs=[];sid=0;cur=[];n=0
    def flush():
        global cur,n
        if cur: pages.append({'c':len(chs)-1,'s':cur})
        cur=[];n=0
    for f in order(d):
        name=os.path.basename(f)[:-6]
        if only and name not in only: continue
        if SKIP.search(name): continue
        s=open(f'{d}/src/epub/{f}').read();body=s[s.index('<body'):]
        parts=re.split(r'(<h[1-4][^>]*>.*?</h[1-4]>)',body,flags=re.S);title=re.search(r'<title>(.*?)</title>',s,re.S);title=clean(title.group(1)) if title else name
        if id!='money' and re.match(r'(Epigraph|Preface|Introduction|Letter from|Dedicat)',title): continue
        body=re.sub(r'<hgroup.*?</hgroup>',' ',body,flags=re.S)
        ps=[clean(x) for x in re.findall(r'<(?:p|li)[ >].*?</(?:p|li)>',re.sub(r'<(header|footer)[\s>].*?</\1>',' ',body,flags=re.S),re.S)]
        ps=[re.sub(r'^>','',x) for x in ps];ps=[x for x in ps if len(x)>1]
        if sum(map(len,ps))<200 and not(id in('tao',)): continue
        flush();chs.append([title,len(pages)])
        for p in ps:
            first=1
            for x in sents(p):
                while x:
                    room=MAX-n
                    if len(x)<=room or (n<120 and len(x)<=MAX): cur.append([first,sid,x]);n+=len(x)+1;first=0;x=''
                    elif room>150 and len(x)>room:
                        k=x.rfind(' ',0,room);cur.append([first,sid,x[:k]]);first=0;x=x[k+1:];flush()
                    else: flush()
                sid+=1
            n+=24
            if n>=MAX-30: flush()
        flush()
    json.dump({'id':id,'ch':chs,'pages':[[p['c'],p['s']] for p in pages]},open(f'{OUT}/{id}.json','w'),ensure_ascii=False,separators=(',',':'))
    idx.append({'id':id,'t':t,'by':by,'yr':yr,'tag':tag,'about':ab,'n':len(pages),'ch':len(chs)})
    print(id,len(chs),len(pages),os.path.getsize(f'{OUT}/{id}.json')//1024,'KB',chs[:3],pages[0]['s'][0][2][:70])
json.dump(idx,open('/home/claude/work/books/index.json','w'),ensure_ascii=False,indent=1)
