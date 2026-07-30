"use client";
import { DocumentLineEditor } from "./document-line-editor";
import { ProductPicker } from "./product-picker";

export function ProductSection({products,lines,onAdd,onLineChange,onRemove,onMove,sources,selectedSourceId,onSourceChange}:{products:any[];lines:any[];onAdd:(p:any)=>void;onLineChange:(i:number,l:any)=>void;onRemove:(i:number)=>void;onMove:(i:number,d:-1|1)=>void;sources?:Array<{id:string;name:string}>;selectedSourceId?:string;onSourceChange?:(id:string)=>void}) {
  return (
    <div className="panel" id="product">
      <div className="section-title-row">
        <h2>2 客户需要的产品</h2>
        <span className="section-count">{lines.length} 项</span>
      </div>
      <ProductPicker products={products} onSelect={onAdd} sources={sources} selectedSourceId={selectedSourceId} onSourceChange={onSourceChange}/>
      {lines.length === 0 ? (
        <p className="product-section-empty">从产品库选择产品后，可继续填写颜色、数量和价格。</p>
      ) : null}
      {lines.map((line,index)=><DocumentLineEditor key={`${line.productId??line.productCode}-${index}`} line={line} index={index} first={index===0} last={index===lines.length-1} single={lines.length===1} onChange={(next)=>onLineChange(index,next)} onRemove={()=>onRemove(index)} onMove={(direction)=>onMove(index,direction)}/>)}
    </div>
  );
}
