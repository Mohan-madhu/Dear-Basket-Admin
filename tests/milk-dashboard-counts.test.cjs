const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const math=require('../App_Utils/Utils/milkDashboardMath');
const root=path.join(__dirname,'..');
const admin=fs.existsSync(path.join(root,'App/Screens/DailyMilk_Dashboard_Admin.js'));
const source=fs.readFileSync(path.join(root,admin?'App/Screens/DailyMilk_Dashboard_Admin.js':'App/PartnerApp/Screens/DailyMilkDashboard.js'),'utf8').replaceAll('\r\n','\n');
const helpers=source.slice(source.indexOf('const formatDate ='),source.indexOf(admin?'/* ----------------------------- FILTERS':'const DATE_FILTERS ='));
const pos=source.indexOf('const summary = useMemo(() => {',source.indexOf('const DashboardSummary ='));
const summaryBody=source.slice(pos+'const summary = useMemo(() => {'.length,source.indexOf('}, [data, entryFilter]);',pos));
const summary=Function(...Object.keys(math),'isDailyMilkCancelled',helpers+';return (data,entryFilter)=>{'+summaryBody+'};')(...Object.values(math),()=>false);
const base={userid:'one',productid:'milk',quantity:1,regular_quantity:1,extra_quantity:0.5,pregnancy_quantity:0.25,cancelled:0,amount:50,milkdeliverytype:'Evening'};
test('header and detail litres reconcile for adjusted, extra, free and cancelled rows in every filter',()=>{
  const rows=[base,{...base,userid:'two',adjustedquantity:0.5},
    {...base,userid:'three',cancelled:1,cancelled_quantity:1.75,total_quantity:0},
    {...base,userid:'zero',adjustedquantity:0,extra_quantity:0,pregnancy_quantity:0}];
  for(const filter of ['all','daily','extra','pregnancy','cancelled']) {
    const header=summary(rows,filter);
    assert.equal(header.totalFinalLitres,rows.reduce((n,r)=>n+math.getQtyByFilter(r,filter),0),filter);
  }
  assert.equal(summary(rows,'all').dailyMilkUsers,2);
  assert.equal(summary(rows,'all').totalFinalLitres,3);
  assert.equal(summary(rows,'all').cancelledLitres,1.75);
});
test('an adjusted half litre keeps the original unit price and pregnancy milk stays free',()=>{
  const row={...base,adjustedquantity:0.5};
  assert.equal(math.getUnitPrice(row),50);
  assert.equal(math.getAmountByFilter(row,'all'),50);
  assert.equal(math.getAmountByFilter(row,'pregnancy'),0);
  assert.equal(math.getTotalQty(row),1.25);
});
test('cancelled entries remain visible without charging or increasing scheduled total',()=>{
  const row={...base,cancelled:'customer request',cancelled_quantity:1.75,total_quantity:0};
  assert.equal(math.splitRowToEntries(row)[0].displayAmount,0);
  assert.equal(math.getAmountByFilter(row,'all'),0);
  assert.equal(math.getAmountByFilter(row,'cancelled'),0);
  assert.equal(summary([row],'all').totalFinalLitres,0);
  assert.equal(summary([row],'cancelled').totalFinalLitres,1.75);
});
test('Other includes missing and unrecognized shifts; session filters partition all rows',()=>{
  const match=Function(...Object.keys(math),'isDailyMilkCancelled',helpers+';return matchesSessionFilter;')(...Object.values(math),()=>false);
  const rows=[base,{...base,milkdeliverytype:'Morning'},{...base,milkdeliverytype:null},{...base,milkdeliverytype:'unconfigured'}];
  assert.equal(rows.filter(r=>match(r,'other')).length,2);
  assert.equal(['morning','evening','other'].reduce((n,f)=>n+rows.filter(r=>match(r,f)).length,0),rows.length);
});
test('product filter labels agree with the selected category header, including cancelled litres',()=>{
  const productCode=source.slice(source.indexOf('const buildProductFilters ='),source.indexOf('const buildProductBreakdown ='));
  const products=Function(...Object.keys(math),'isDailyMilkCancelled',helpers+productCode+';return buildProductFilters;')(...Object.values(math),()=>false);
  const rows=[base,{...base,userid:'cancelled',productid:'cancelled-milk',cancelled:'1',cancelled_quantity:1.75,total_quantity:0}];
  for(const filter of ['all','daily','extra','pregnancy','cancelled']) {
    const labels=products(rows,filter);
    assert.equal(labels[0].litres,summary(rows,filter).totalFinalLitres,filter);
    assert.equal(labels.slice(1).reduce((n,p)=>n+p.litres,0),labels[0].litres,filter);
  }
  assert.equal(products(rows,'cancelled').length,2);
  assert.equal(products(rows,'cancelled')[1].key,'cancelled-milk');
});
