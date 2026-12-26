package luoyinfu.deepseek.service.impl;

import com.baomidou.mybatisplus.spring.service.impl.ServiceImpl;
import luoyinfu.deepseek.entity.OrderItems;
import luoyinfu.deepseek.service.OrderItemsService;
import luoyinfu.deepseek.mapper.OrderItemsMapper;
import org.springframework.stereotype.Service;

/**
* @author luoyinfu
* @description 针对表【order_items】的数据库操作Service实现
* @createDate 2026-12-20 19:10:58
*/
@Service
public class OrderItemsServiceImpl extends ServiceImpl<OrderItemsMapper, OrderItems>
    implements OrderItemsService{

}




