package luoyinfu.deepseek.service.impl;

import com.baomidou.mybatisplus.spring.service.impl.ServiceImpl;
import luoyinfu.deepseek.entity.Orders;
import luoyinfu.deepseek.service.OrdersService;
import luoyinfu.deepseek.mapper.OrdersMapper;
import org.springframework.stereotype.Service;

/**
* @author luoyinfu
* @description 针对表【orders】的数据库操作Service实现
* @createDate 2026-12-20 19:10:58
*/
@Service
public class OrdersServiceImpl extends ServiceImpl<OrdersMapper, Orders>
    implements OrdersService{

}




