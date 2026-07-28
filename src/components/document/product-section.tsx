"use client";
import { DocumentLineEditor } from "./document-line-editor";
import { ProductPicker } from "./product-picker";
export function ProductSection({products,lines,onAdd,onLineChange,onRemove,onMove}:{products:any[];lines:any[];onAdd:(p:any)=>void;onLineChange:(i:number,l:any)=>void;onRemove:(i:number)=>void;onMove:(i:number,d:-1|1)=>void}){return <div className="panel" id="product"><h2>2 客户需要的产品</h2><ProductPicker products={products} onSelect={onAdd}/>{lines.map((line,index)=><DocumentLineEditor key={`${line.productId??line.productCode}-${index}`} line={line} index={index} first={index===0} last={index===lines.length-1} single={lines.length===1} onChange={(next)=>onLineChange(index,next)} onRemove={()=>onRemove(index)} onMove={(direction)=>onMove(index,direction)}/>)}</div>}
