"""Export fixed-shape ResNet34 U-Net without importing PyTorch or repository code."""
import onnx
from onnx import helper as h, numpy_helper as nh, TensorProto
from safetensors.numpy import load_file
from prepare_model import weights, BASE
import numpy as np
import json

params = load_file(weights)
nodes,constants=[],{}
def op(kind,*inputs,**kwargs):
    out='v'+str(len(nodes))
    for i in inputs:
        if i in params and i not in constants:
            constants[i]=nh.from_array(params[i],i)
    nodes.append(h.make_node(kind,list(inputs),[out],**kwargs))
    return out

def conv(x,c,b,s=1):
    p=params[c+'.weight'].shape[-1]//2
    y=op('Conv',x,c+'.weight',strides=[s,s],pads=[p]*4)
    return op('BatchNormalization',y,*[b+'.'+k for k in ['weight','bias','running_mean','running_var']],epsilon=1e-5)

x=op('Relu',conv('rgb','encoder.conv1','encoder.bn1',2))
skips=[x]
x=op('MaxPool',x,kernel_shape=[3,3],strides=[2,2],pads=[1]*4)
for stage,count in enumerate([3,4,6,3],1):
    for block in range(count):
        k=f'encoder.layer{stage}.{block}.'
        step=2 if stage>1 and block==0 else 1
        shortcut=x if step==1 else conv(x,k+'downsample.0',k+'downsample.1',2)
        y=op('Relu',conv(x,k+'conv1',k+'bn1',step))
        x=op('Relu',op('Add',conv(y,k+'conv2',k+'bn2'),shortcut))
    skips.append(x)
params['scale']=np.array([1,1,2,2],dtype=np.float32)
for i in range(5):
    x=op('Resize',x,'','scale',mode='nearest',coordinate_transformation_mode='asymmetric',nearest_mode='floor')
    if i<4:x=op('Concat',x,skips[3-i],axis=1)
    for j in [1,2]:
        k=f'decoder.blocks.{i}.conv{j}.'
        x=op('Relu',conv(x,k+'0',k+'1'))
x=op('Conv',x,'segmentation_head.0.weight','segmentation_head.0.bias',pads=[1]*4)
x=op('ArgMax',x,axis=1,keepdims=0)
x=op('Cast',x,to=TensorProto.UINT8)
graph=h.make_graph(nodes,'volum',[h.make_tensor_value_info('rgb',TensorProto.FLOAT,[1,3,512,512])],
                   [h.make_tensor_value_info(x,TensorProto.UINT8,[1,512,512])],list(constants.values()))
model=h.make_model(graph,opset_imports=[h.make_opsetid('',17)],ir_version=9)
onnx.checker.check_model(model)
# Store large tensors separately so the worker can map them without
# parsing another 98 MB protobuf in a memory-constrained web service.
(BASE/'residential.data').unlink(missing_ok=True)
onnx.save(model,BASE/'residential.onnx',save_as_external_data=True,
          all_tensors_to_one_file=True,location='residential.data',size_threshold=4096)
print('ONNX verified and saved')
